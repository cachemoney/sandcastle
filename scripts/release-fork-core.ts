export const PACKAGE_NAME = "@ai-hero/sandcastle";
export const REPOSITORY_URL = "https://github.com/cachemoney/sandcastle";
export const SOURCE_BRANCH = "cachemoney/main";
export const DIST_BRANCH = "cachemoney/dist";
export const FORK_TAG_MARKER = "-cachemoney.";

export interface ReleaseOptions {
  readonly dryRun: boolean;
  readonly tag: boolean;
  readonly push: boolean;
  readonly smokeTest: boolean;
  readonly skipBuild: boolean;
  readonly allowDirty: boolean;
  readonly anyVersion: boolean;
  readonly version: string | undefined;
  readonly remote: string;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Computes the next sequential fork release version (`<upstreamVersion>-cachemoney.<n>`)
 * from existing git tags matching `v<upstreamVersion>-cachemoney.<n>`.
 */
export const nextForkVersion = (
  upstreamVersion: string,
  existingTags: readonly string[],
): string => {
  const prefix = `v${upstreamVersion}${FORK_TAG_MARKER}`;
  let max = 0;
  for (const tag of existingTags) {
    if (!tag.startsWith(prefix)) {
      continue;
    }
    const suffix = tag.slice(prefix.length);
    if (!/^\d+$/u.test(suffix)) {
      continue;
    }
    const parsed = Math.trunc(Number(suffix));
    if (parsed > max) {
      max = parsed;
    }
  }
  return `${upstreamVersion}${FORK_TAG_MARKER}${String(max + 1)}`;
};

/**
 * Computes a rolling prerelease version for untagged builds on `cachemoney/dist`.
 */
export const rollingForkVersion = (
  upstreamVersion: string,
  shortSha: string,
): string => `${upstreamVersion}${FORK_TAG_MARKER}dev.${shortSha}`;

/**
 * Validates that a fork version string is non-empty, contains no whitespace,
 * and carries `-cachemoney.` unless `allowAnyVersion` is set.
 */
export const validateForkVersion = (
  version: string,
  allowAnyVersion: boolean,
): string => {
  if (version.length === 0 || /\s/u.test(version)) {
    throw new Error(`Invalid fork version: ${JSON.stringify(version)}.`);
  }
  if (!allowAnyVersion && !version.includes(FORK_TAG_MARKER)) {
    throw new Error(
      `Version ${version} has no \`${FORK_TAG_MARKER}<n>\` marker. Pass --any-version to override.`,
    );
  }
  return version;
};

/**
 * Rewrites a staged `package.json` manifest for `cachemoney/dist`:
 * keeps `@ai-hero/sandcastle`, sets the fork version and repository URL,
 * and strips `scripts` and `devDependencies`.
 */
export const buildDistManifest = (
  staged: Record<string, unknown>,
  forkVersion: string,
): Record<string, unknown> => {
  if (staged["name"] !== PACKAGE_NAME) {
    throw new Error(
      `Expected package name ${PACKAGE_NAME}, got ${String(staged["name"])}.`,
    );
  }
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(staged)) {
    if (key === "scripts" || key === "devDependencies") {
      continue;
    }
    result[key] = value;
  }
  result["version"] = forkVersion;
  const repo = isRecord(staged["repository"]) ? staged["repository"] : {};
  result["repository"] = {
    type: typeof repo["type"] === "string" ? repo["type"] : "git",
    ...repo,
    url: REPOSITORY_URL,
  };
  return result;
};

const readValueArg = (
  argv: readonly string[],
  index: number,
  flag: string,
): string => {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) {
    throw new Error(`Flag ${flag} requires a value.`);
  }
  return value;
};

const BOOLEAN_FLAG_KEYS = new Map<
  string,
  keyof Omit<ReleaseOptions, "version" | "remote">
>([
  ["--dry-run", "dryRun"],
  ["--tag", "tag"],
  ["--push", "push"],
  ["--smoke-test", "smokeTest"],
  ["--skip-build", "skipBuild"],
  ["--allow-dirty", "allowDirty"],
  ["--any-version", "anyVersion"],
]);

/** Parses CLI arguments for `scripts/release-fork.ts`. */
export const parseCliArgs = (argv: readonly string[]): ReleaseOptions => {
  const options = {
    dryRun: false,
    tag: false,
    push: false,
    smokeTest: false,
    skipBuild: false,
    allowDirty: false,
    anyVersion: false,
    version: undefined as string | undefined,
    remote: "origin",
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    const boolKey = arg === undefined ? undefined : BOOLEAN_FLAG_KEYS.get(arg);
    if (boolKey !== undefined) {
      options[boolKey] = true;
    } else if (arg === "--version") {
      options.version = readValueArg(argv, i, arg);
      i += 1;
    } else if (arg === "--remote") {
      options.remote = readValueArg(argv, i, arg);
      i += 1;
    } else {
      throw new Error(`Unknown option: ${String(arg)}`);
    }
    i += 1;
  }

  return options;
};
