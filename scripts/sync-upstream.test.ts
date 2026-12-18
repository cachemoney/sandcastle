import { describe, expect, it } from "vitest";
import {
  DEFAULT_UPSTREAM_URL,
  buildVerifySteps,
  parseSyncArgs,
} from "./sync-upstream-core.ts";

describe("parseSyncArgs", () => {
  it("defaults all flags and upstream URL", () => {
    expect(parseSyncArgs([])).toStrictEqual({
      checkOnly: false,
      skipVerify: false,
      noFetch: false,
      upstreamUrl: DEFAULT_UPSTREAM_URL,
    });
  });

  it("parses flags and custom upstream URL", () => {
    expect(
      parseSyncArgs([
        "--check-only",
        "--skip-verify",
        "--no-fetch",
        "--upstream-url",
        "https://example.com/upstream.git",
      ]),
    ).toStrictEqual({
      checkOnly: true,
      skipVerify: true,
      noFetch: true,
      upstreamUrl: "https://example.com/upstream.git",
    });
  });

  it("rejects unknown options and missing values", () => {
    expect(() => parseSyncArgs(["--bogus"])).toThrow(/Unknown option/u);
    expect(() => parseSyncArgs(["--upstream-url"])).toThrow(
      /requires a value/u,
    );
  });
});

describe("buildVerifySteps", () => {
  it("runs legacy + e2e split on linux", () => {
    const steps = buildVerifySteps("linux");
    expect(steps.map((s) => `${s.command} ${s.args.join(" ")}`)).toStrictEqual([
      "npm run format:check",
      "npm run typecheck",
      "npm run agent-config -- --check",
      "npm run build",
      "npm run api:report -- --check",
      "npm run lint",
      "npx vitest run --project tooling --project legacy",
      "npx vitest run --project e2e",
      "npx tsx scripts/release-fork.ts --skip-build --dry-run --smoke-test",
    ]);
  });

  it("runs e2e + tooling on darwin", () => {
    const steps = buildVerifySteps("darwin");
    expect(steps.map((s) => `${s.command} ${s.args.join(" ")}`)).toStrictEqual([
      "npm run format:check",
      "npm run typecheck",
      "npm run agent-config -- --check",
      "npm run build",
      "npm run api:report -- --check",
      "npm run lint",
      "npx vitest run --project e2e --project tooling",
      "npx tsx scripts/release-fork.ts --skip-build --dry-run --smoke-test",
    ]);
  });
});
