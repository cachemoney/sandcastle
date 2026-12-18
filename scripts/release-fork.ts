// Distribute this fork directly from GitHub via the pre-built
// `cachemoney/dist` orphan branch and `v<version>` tags (ADR 0027).
//
//   npx tsx scripts/release-fork.ts                        build and update local cachemoney/dist
//   npx tsx scripts/release-fork.ts --dry-run --smoke-test stage, commit object, smoke-test, clean up
//   npx tsx scripts/release-fork.ts --push --smoke-test    build, smoke-test, push cachemoney/dist
//   npx tsx scripts/release-fork.ts --tag --push --smoke-test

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
import type { ReleaseOptions } from "./release-fork-core.ts";
import {
  PACKAGE_NAME,
  SOURCE_BRANCH,
  buildDistManifest,
  isRecord,
  nextForkVersion,
  parseCliArgs,
  rollingForkVersion,
  validateForkVersion,
} from "./release-fork-core.ts";
import type { CheckoutState } from "./release-fork-git.ts";
import {
  commitStagedTree,
  fetchRemoteState,
  publishRefs,
} from "./release-fork-git.ts";
import { runCommand, runSmokeCheck } from "./release-fork-smoke.ts";

const ROOT = join(import.meta.dirname, "..");

interface Manifest extends Record<string, unknown> {
  readonly name: string;
  readonly version: string;
}

interface Packed {
  readonly files: readonly { readonly path: string }[];
  readonly entryCount: number;
}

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

const run = (command: string, cliArgs: readonly string[]): string =>
  runCommand(command, cliArgs, { cwd: ROOT });

const readManifest = (filePath: string): Manifest => {
  const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
  if (!isManifest(parsed)) {
    throw new Error(`${filePath} has no name and version`);
  }
  return parsed;
};

const inspectCheckout = (options: ReleaseOptions): CheckoutState => {
  const manifest = readManifest(join(ROOT, "package.json"));
  if (manifest.name !== PACKAGE_NAME) {
    throw new Error(
      `Expected package.json name ${PACKAGE_NAME}, got ${manifest.name}.`,
    );
  }
  const dirty = run("git", ["status", "--porcelain"]).trim();
  if (dirty !== "" && !options.allowDirty) {
    throw new Error(
      `The working tree has changes; commit or stash them first. (--allow-dirty overrides.)\n${dirty}`,
    );
  }
  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
  if (branch !== SOURCE_BRANCH) {
    console.warn(
      `release-fork: warning: on branch ${branch}, not ${SOURCE_BRANCH} (ADR 0025).`,
    );
  }
  return {
    upstreamVersion: manifest.version,
    branch,
    fullSha: run("git", ["rev-parse", "HEAD"]).trim(),
    shortSha: run("git", ["rev-parse", "--short", "HEAD"]).trim(),
  };
};

const resolveVersion = (
  options: ReleaseOptions,
  checkout: CheckoutState,
): string => {
  if (options.version !== undefined) {
    return validateForkVersion(options.version, options.anyVersion);
  }
  if (options.tag) {
    const existingTags = run("git", ["tag", "--list"])
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return nextForkVersion(checkout.upstreamVersion, existingTags);
  }
  return rollingForkVersion(checkout.upstreamVersion, checkout.shortSha);
};

const buildWithForkVersion = (forkVersion: string): void => {
  run("npx", [
    "tsup",
    `--define.__SANDCASTLE_VERSION__=${JSON.stringify(forkVersion)}`,
  ]);
  run("node", ["scripts/copy-templates.mjs"]);
  run("node", ["scripts/check-public-types-effect-free.mjs"]);
};

const stageDist = (packed: Packed, forkVersion: string): string => {
  const staging = mkdtempSync(join(tmpdir(), "sandcastle-dist-"));
  for (const { path: relPath } of packed.files) {
    const target = join(staging, relPath);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(ROOT, relPath), target, { recursive: true });
  }
  const staged = readManifest(join(staging, "package.json"));
  const rewritten = buildDistManifest(staged, forkVersion);
  writeFileSync(
    join(staging, "package.json"),
    `${JSON.stringify(rewritten, null, 2)}\n`,
  );
  return staging;
};

const executeRelease = (options: ReleaseOptions): string => {
  const checkout = inspectCheckout(options);
  if (!options.dryRun && (options.push || options.tag)) {
    fetchRemoteState(ROOT, options.remote);
  }
  const forkVersion = resolveVersion(options, checkout);
  if (!options.skipBuild) {
    buildWithForkVersion(forkVersion);
  }
  const packed = firstItem(
    run("npm", ["pack", "--dry-run", "--ignore-scripts", "--json"]),
    "npm pack",
    isPacked,
  );
  const staging = stageDist(packed, forkVersion);
  try {
    const commitSha = commitStagedTree({
      root: ROOT,
      staging,
      forkVersion,
      checkout,
      remote: options.remote,
    });
    console.log(
      `${options.dryRun ? "Dry-run" : "Staged"} ${PACKAGE_NAME}@${forkVersion} from ${checkout.branch} ${checkout.shortSha} (${String(packed.entryCount)} files, tree commit ${commitSha.slice(0, 7)})`,
    );
    if (options.smokeTest) {
      runSmokeCheck({
        root: ROOT,
        commitSha,
        expectedVersion: forkVersion,
        allowUpstreamVersion: options.skipBuild
          ? checkout.upstreamVersion
          : undefined,
      });
      console.log("Smoke test passed.");
    }
    if (options.dryRun) {
      return "Dry run: no branch, tag, or remote ref was modified.";
    }
    return publishRefs({ root: ROOT, options, commitSha, forkVersion });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
};

const main = (): number => {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    console.log(executeRelease(options));
    return 0;
  } catch (error) {
    console.error(
      `release-fork: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
};

process.exitCode = main();
