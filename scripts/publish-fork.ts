// Publish this fork under its own name (ADR 0027).
//
// The source keeps upstream's package name, `@ai-hero/sandcastle`, so every
// import, init template and doc stays as upstream's. This script builds the
// package, stages what `npm pack` would put in it, gives the staged package
// the fork's name and repository, and publishes the staging directory.
// Nothing in the checkout changes.
//
//   npx tsx scripts/publish-fork.ts              build, stage, publish
//   npx tsx scripts/publish-fork.ts --dry-run    everything but the publish
//   npx tsx scripts/publish-fork.ts --skip-build
//
// The version is whatever package.json says, and must carry the fork's
// prerelease tag (`0.21.0-cachemoney.0`): changesets' prerelease mode gives it
// that shape (`npx changeset pre enter cachemoney`, then `npx changeset version`
// as usual). A version without it is refused, as it would be a fork release
// under a version number upstream may use.
//
// A host repo installs the result under upstream's name, so its imports keep
// working:
//
//   npm install @ai-hero/sandcastle@npm:@cachemoney/sandcastle@<version>

import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const NAME = "@cachemoney/sandcastle";
const REPOSITORY_URL = "https://github.com/cachemoney/sandcastle";
const PRERELEASE_TAG = "-cachemoney.";
const BRANCH = "cachemoney/main";

const ROOT = join(import.meta.dirname, "..");

interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly repository?: unknown;
}

/** What `npm pack --dry-run --json` lists: the files a tarball would hold. */
interface Packed {
  readonly files: readonly { readonly path: string }[];
  readonly entryCount: number;
}

/** What `npm publish --json` reports. */
interface Published {
  readonly name: string;
  readonly version: string;
  readonly filename: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isManifest = (value: unknown): value is Manifest =>
  isRecord(value) &&
  typeof value["name"] === "string" &&
  typeof value["version"] === "string";

const isPacked = (value: unknown): value is Packed =>
  isRecord(value) &&
  Array.isArray(value["files"]) &&
  value["files"].every(
    (file) => isRecord(file) && typeof file["path"] === "string",
  );

const isPublished = (value: unknown): value is Published =>
  isRecord(value) &&
  typeof value["name"] === "string" &&
  typeof value["version"] === "string" &&
  typeof value["filename"] === "string";

/** The first item of a JSON array that npm printed, checked to be a `T`. */
const firstItem = <T>(
  json: string,
  printedBy: string,
  isT: (value: unknown) => value is T,
): T => {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed) || !isT(parsed[0])) {
    throw new Error(`${printedBy} printed something unexpected: ${json}`);
  }
  return parsed[0];
};

/** Runs a command in `cwd` and returns its stdout; a failure throws. */
const run = (
  command: string,
  cliArgs: readonly string[],
  cwd: string = ROOT,
): string => {
  const result = spawnSync(command, cliArgs, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    shell: process.platform === "win32",
  });
  const failed = result.error !== undefined || result.status !== 0;
  if (failed) {
    throw new Error(
      `${command} ${cliArgs.join(" ")} failed: ${result.error?.message ?? `exit ${String(result.status)}`}`,
    );
  }
  return result.stdout;
};

/** The package.json at `path`. */
const readManifest = (path: string): Manifest => {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isManifest(parsed)) {
    throw new Error(`${path} has no name and version`);
  }
  return parsed;
};

/** What is being published, once the checks that guard a release pass. */
interface Release {
  readonly manifest: Manifest;
  readonly branch: string;
  readonly commit: string;
}

/** Checks the checkout, and describes the release it would make. */
const checkRelease = (flags: ReadonlySet<string>): Release => {
  const manifest = readManifest(join(ROOT, "package.json"));
  if (manifest.name === NAME) {
    throw new Error(
      `package.json is already named ${NAME}. ADR 0027 keeps the source under upstream's name and renames only at publish time; rename it back.`,
    );
  }
  if (
    !flags.has("--any-version") &&
    !manifest.version.includes(PRERELEASE_TAG)
  ) {
    throw new Error(
      `version ${manifest.version} has no \`${PRERELEASE_TAG}<n>\` prerelease, so it is not a fork release. Run \`npx changeset pre enter cachemoney\`, then \`npx changeset version\`. (--any-version publishes it anyway.)`,
    );
  }
  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
  const commit = run("git", ["rev-parse", "--short", "HEAD"]).trim();
  const dirty = run("git", ["status", "--porcelain"]).trim();
  if (dirty !== "" && !flags.has("--allow-dirty")) {
    throw new Error(
      `the working tree has changes; commit or stash them first. (--allow-dirty publishes anyway.)\n${dirty}`,
    );
  }
  if (branch !== BRANCH) {
    console.warn(
      `publish-fork: warning: on branch ${branch}, not ${BRANCH} (ADR 0025).`,
    );
  }
  return { manifest, branch, commit };
};

/**
 * Copies what a pack would hold into a fresh directory, under the fork's
 * name. Returns the directory, for the caller to publish and remove.
 */
const stage = (packed: Packed): string => {
  const staging = mkdtempSync(join(tmpdir(), "sandcastle-fork-"));
  for (const { path } of packed.files) {
    const target = join(staging, path);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(ROOT, path), target, { recursive: true });
  }
  // npm re-serializes package.json when it packs; the staged one is the same
  // serialization with the fork's name, and its repository pointing at the
  // fork's own repo rather than upstream's.
  const staged = readManifest(join(staging, "package.json"));
  const forked = {
    ...staged,
    name: NAME,
    ...(isRecord(staged.repository)
      ? { repository: { ...staged.repository, url: REPOSITORY_URL } }
      : {}),
  };
  writeFileSync(
    join(staging, "package.json"),
    `${JSON.stringify(forked, null, 2)}\n`,
  );
  return staging;
};

/** `npm publish` of a staged directory; with `dryRun`, everything but. */
const publishStaged = (staging: string, dryRun: boolean): string => {
  // No lifecycle script of a staged copy: the build already ran, and the
  // scripts expect the checkout (`prepare` installs husky's hooks).
  const printed = run("npm", [
    "publish",
    staging,
    "--access",
    "public",
    "--ignore-scripts",
    "--json",
    ...(dryRun ? ["--dry-run"] : []),
  ]);
  if (dryRun) {
    return "Dry run: nothing was published.";
  }
  const result = firstItem(printed, "npm publish", isPublished);
  return `Published ${result.name}@${result.version} (${result.filename}). A host repo installs it as:
  npm install @ai-hero/sandcastle@npm:${result.name}@${result.version}`;
};

const publish = (flags: ReadonlySet<string>): string => {
  const dryRun = flags.has("--dry-run");
  const { manifest, branch, commit } = checkRelease(flags);
  if (!flags.has("--skip-build")) {
    run("npm", ["run", "build"]);
  }
  // `npm pack --dry-run --json` lists exactly what a pack would put in the
  // tarball, honoring `files`, .npmignore and .gitignore.
  const packed = firstItem(
    run("npm", ["pack", "--dry-run", "--json"]),
    "npm pack",
    isPacked,
  );
  const staging = stage(packed);
  try {
    console.log(
      `${dryRun ? "Would publish" : "Publishing"} ${NAME}@${manifest.version} from ${branch} ${commit} (${packed.entryCount} files)`,
    );
    return publishStaged(staging, dryRun);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
};

const main = (): number => {
  try {
    console.log(publish(new Set(process.argv.slice(2))));
  } catch (error) {
    console.error(
      `publish-fork: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
  return 0;
};

process.exitCode = main();
