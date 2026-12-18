import { describe, expect, it } from "vitest";
import {
  PACKAGE_NAME,
  REPOSITORY_URL,
  buildDistManifest,
  nextForkVersion,
  parseCliArgs,
  rollingForkVersion,
  validateForkVersion,
} from "./release-fork-core.ts";

describe("nextForkVersion", () => {
  it("starts at -cachemoney.1 when no matching tags exist", () => {
    expect(nextForkVersion("0.20.0", [])).toBe("0.20.0-cachemoney.1");
    expect(nextForkVersion("0.20.0", ["v0.19.0-cachemoney.4", "v0.20.0"])).toBe(
      "0.20.0-cachemoney.1",
    );
  });

  it("increments past the highest matching numeric tag", () => {
    expect(
      nextForkVersion("0.20.0", [
        "v0.20.0-cachemoney.1",
        "v0.20.0-cachemoney.3",
        "v0.20.0-cachemoney.2",
        "v0.20.0-cachemoney.dev.abc1234",
      ]),
    ).toBe("0.20.0-cachemoney.4");
  });
});

describe("rollingForkVersion", () => {
  it("formats a dev prerelease version with the short sha", () => {
    expect(rollingForkVersion("0.20.0", "79f155d")).toBe(
      "0.20.0-cachemoney.dev.79f155d",
    );
  });
});

describe("validateForkVersion", () => {
  it("accepts fork versions carrying -cachemoney.", () => {
    expect(validateForkVersion("0.20.0-cachemoney.1", false)).toBe(
      "0.20.0-cachemoney.1",
    );
  });

  it("rejects versions without -cachemoney. unless allowAnyVersion is set", () => {
    expect(() => validateForkVersion("0.20.0", false)).toThrow(
      /`-cachemoney.<n>`/u,
    );
    expect(validateForkVersion("0.20.0", true)).toBe("0.20.0");
  });

  it("rejects empty or whitespace-containing versions", () => {
    expect(() => validateForkVersion("", true)).toThrow(
      /Invalid fork version/u,
    );
    expect(() => validateForkVersion("0.20.0-cachemoney.1 bad", false)).toThrow(
      /Invalid fork version/u,
    );
  });
});

describe("buildDistManifest", () => {
  it("strips scripts and devDependencies while keeping runtime fields", () => {
    const manifest = buildDistManifest(
      {
        name: PACKAGE_NAME,
        version: "0.20.0",
        description: "CLI",
        type: "module",
        main: "./dist/index.js",
        types: "./dist/index.d.ts",
        exports: { ".": { import: "./dist/index.js" } },
        bin: { sandcastle: "dist/main.js" },
        scripts: { prepare: "husky", build: "tsup" },
        devDependencies: { typescript: "6.0.2" },
        dependencies: { "@clack/prompts": "^1.1.0" },
        peerDependencies: { e2b: ">=2.62.0 <3.0.0" },
        peerDependenciesMeta: { e2b: { optional: true } },
        repository: {
          type: "git",
          url: "https://github.com/mattpocock/sandcastle",
        },
        files: ["dist"],
      },
      "0.20.0-cachemoney.1",
    );

    expect(manifest["name"]).toBe(PACKAGE_NAME);
    expect(manifest["version"]).toBe("0.20.0-cachemoney.1");
    expect(manifest["scripts"]).toBeUndefined();
    expect(manifest["devDependencies"]).toBeUndefined();
    expect(manifest["exports"]).toStrictEqual({
      ".": { import: "./dist/index.js" },
    });
    expect(manifest["bin"]).toStrictEqual({ sandcastle: "dist/main.js" });
    expect(manifest["dependencies"]).toStrictEqual({
      "@clack/prompts": "^1.1.0",
    });
    expect(manifest["peerDependencies"]).toStrictEqual({
      e2b: ">=2.62.0 <3.0.0",
    });
    expect(manifest["files"]).toStrictEqual(["dist"]);
    expect(manifest["repository"]).toStrictEqual({
      type: "git",
      url: REPOSITORY_URL,
    });
  });

  it("rejects manifests whose package name differs from upstream", () => {
    expect(() =>
      buildDistManifest(
        { name: "@cachemoney/sandcastle", version: "0.20.0" },
        "0.20.0-cachemoney.1",
      ),
    ).toThrow(/Expected package name/u);
  });
});

describe("parseCliArgs", () => {
  it("parses flags and value arguments", () => {
    expect(
      parseCliArgs([
        "--dry-run",
        "--tag",
        "--push",
        "--smoke-test",
        "--skip-build",
        "--allow-dirty",
        "--any-version",
        "--version",
        "0.20.0-cachemoney.9",
        "--remote",
        "fork",
      ]),
    ).toStrictEqual({
      dryRun: true,
      tag: true,
      push: true,
      smokeTest: true,
      skipBuild: true,
      allowDirty: true,
      anyVersion: true,
      version: "0.20.0-cachemoney.9",
      remote: "fork",
    });
  });

  it("defaults options when no arguments are passed", () => {
    expect(parseCliArgs([])).toStrictEqual({
      dryRun: false,
      tag: false,
      push: false,
      smokeTest: false,
      skipBuild: false,
      allowDirty: false,
      anyVersion: false,
      version: undefined,
      remote: "origin",
    });
  });

  it("rejects unknown flags and missing flag values", () => {
    expect(() => parseCliArgs(["--unknown"])).toThrow(/Unknown option/u);
    expect(() => parseCliArgs(["--version"])).toThrow(/requires a value/u);
    expect(() => parseCliArgs(["--remote", "--push"])).toThrow(
      /requires a value/u,
    );
  });
});
