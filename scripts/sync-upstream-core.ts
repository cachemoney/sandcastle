export const DEFAULT_UPSTREAM_URL =
  "https://github.com/mattpocock/sandcastle.git";
export const UPSTREAM_REMOTE = "upstream";
export const UPSTREAM_BRANCH = "main";
export const FORK_BRANCH = "cachemoney/main";

export interface SyncOptions {
  readonly checkOnly: boolean;
  readonly skipVerify: boolean;
  readonly noFetch: boolean;
  readonly upstreamUrl: string;
}

export interface VerifyStep {
  readonly command: string;
  readonly args: readonly string[];
}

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

/** Parses CLI arguments for `scripts/sync-upstream.ts`. */
export const parseSyncArgs = (argv: readonly string[]): SyncOptions => {
  let checkOnly = false;
  let skipVerify = false;
  let noFetch = false;
  let upstreamUrl = DEFAULT_UPSTREAM_URL;

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === "--check-only") {
      checkOnly = true;
    } else if (arg === "--skip-verify") {
      skipVerify = true;
    } else if (arg === "--no-fetch") {
      noFetch = true;
    } else if (arg === "--upstream-url") {
      upstreamUrl = readValueArg(argv, i, arg);
      i += 1;
    } else {
      throw new Error(`Unknown option: ${String(arg)}`);
    }
    i += 1;
  }

  return { checkOnly, skipVerify, noFetch, upstreamUrl };
};

/** Returns the ordered verification commands for the host platform. */
export const buildVerifySteps = (platform: string): readonly VerifyStep[] => {
  const testSteps: readonly VerifyStep[] =
    platform === "linux"
      ? [
          {
            command: "npx",
            args: [
              "vitest",
              "run",
              "--project",
              "tooling",
              "--project",
              "legacy",
            ],
          },
          { command: "npx", args: ["vitest", "run", "--project", "e2e"] },
        ]
      : [
          {
            command: "npx",
            args: ["vitest", "run", "--project", "e2e", "--project", "tooling"],
          },
        ];

  return [
    { command: "npm", args: ["run", "format:check"] },
    { command: "npm", args: ["run", "typecheck"] },
    { command: "npm", args: ["run", "agent-config", "--", "--check"] },
    { command: "npm", args: ["run", "build"] },
    { command: "npm", args: ["run", "api:report", "--", "--check"] },
    { command: "npm", args: ["run", "lint"] },
    ...testSteps,
    {
      command: "npx",
      args: [
        "tsx",
        "scripts/release-fork.ts",
        "--skip-build",
        "--dry-run",
        "--smoke-test",
      ],
    },
  ];
};
