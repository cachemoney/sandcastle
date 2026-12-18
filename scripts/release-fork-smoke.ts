import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { PACKAGE_NAME, isRecord } from "./release-fork-core.ts";

export interface RunOptions {
  readonly cwd?: string;
  readonly env?: Record<string, string>;
}

export interface SmokeCheckOptions {
  readonly root: string;
  readonly commitSha: string;
  readonly expectedVersion: string;
  readonly allowUpstreamVersion: string | undefined;
}

export const runCommand = (
  command: string,
  cliArgs: readonly string[],
  options: RunOptions = {},
): string => {
  const result = spawnSync(command, cliArgs, {
    cwd: options.cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    shell: process.platform === "win32",
    env:
      options.env === undefined
        ? process.env
        : { ...process.env, ...options.env },
  });
  if (result.error !== undefined || result.status !== 0) {
    throw new Error(
      `${command} ${cliArgs.join(" ")} failed: ${result.error?.message ?? `exit ${String(result.status)}`}`,
    );
  }
  return result.stdout;
};

export const tryRunCommand = (
  command: string,
  cliArgs: readonly string[],
  cwd?: string,
): string | undefined => {
  const result = spawnSync(command, cliArgs, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  return result.error === undefined && result.status === 0
    ? result.stdout
    : undefined;
};

const verifyInstalledManifest = (
  smokeDir: string,
  expectedVersion: string,
): void => {
  const manifestPath = join(
    smokeDir,
    "node_modules",
    PACKAGE_NAME,
    "package.json",
  );
  const parsed: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!isRecord(parsed)) {
    throw new Error(`Invalid installed package.json at ${manifestPath}`);
  }
  if (
    parsed["version"] !== expectedVersion ||
    "scripts" in parsed ||
    "devDependencies" in parsed
  ) {
    throw new Error(`Unexpected installed manifest: ${JSON.stringify(parsed)}`);
  }
};

const verifyInstalledExports = (smokeDir: string): void => {
  const script = [
    `import assert from "node:assert/strict";`,
    `const main = await import(${JSON.stringify(PACKAGE_NAME)});`,
    `assert.equal(typeof main.run, "function");`,
    `const bw = await import(${JSON.stringify(`${PACKAGE_NAME}/sandboxes/bwrap`)});`,
    `assert.equal(typeof bw.bwrap, "function");`,
    `const sb = await import(${JSON.stringify(`${PACKAGE_NAME}/sandboxes/seatbelt`)});`,
    `assert.equal(typeof sb.seatbelt, "function");`,
  ].join(" ");
  runCommand("node", ["--input-type=module", "-e", script], { cwd: smokeDir });
};

const verifyInstalledCli = (
  smokeDir: string,
  expectedVersion: string,
  allowUpstreamVersion: string | undefined,
): void => {
  const templatePath = join(
    smokeDir,
    "node_modules",
    PACKAGE_NAME,
    "dist",
    "templates",
    "parallel-planner-with-review-opencode",
    "main.mts",
  );
  if (!existsSync(templatePath)) {
    throw new Error(`Missing installed template: ${templatePath}`);
  }
  const rawCliVersion = runCommand(
    join(smokeDir, "node_modules", ".bin", "sandcastle"),
    ["--version"],
    { cwd: smokeDir },
  );
  const cliVersion = stripVTControlCharacters(rawCliVersion).trim();
  const matchesExpected =
    cliVersion === expectedVersion ||
    (allowUpstreamVersion !== undefined && cliVersion === allowUpstreamVersion);
  if (!matchesExpected) {
    throw new Error(
      `CLI --version returned ${cliVersion}, expected ${expectedVersion}.`,
    );
  }
};

/**
 * Installs the staged git commit into a throwaway directory via `git+file://`
 * and verifies manifest fields, entry-point imports, templates, and CLI `--version`.
 */
export const runSmokeCheck = (options: SmokeCheckOptions): void => {
  const smokeTag = `sandcastle-smoke-${String(process.pid)}`;
  const smokeRef = `refs/tags/${smokeTag}`;
  const smokeDir = mkdtempSync(join(tmpdir(), "sandcastle-smoke-"));
  runCommand("git", ["update-ref", smokeRef, options.commitSha], {
    cwd: options.root,
  });
  try {
    writeFileSync(
      join(smokeDir, "package.json"),
      `${JSON.stringify({ name: "smoke", private: true, type: "module" }, null, 2)}\n`,
    );
    runCommand(
      "npm",
      [
        "install",
        "--no-audit",
        "--no-fund",
        `git+file://${options.root}#${smokeTag}`,
      ],
      { cwd: smokeDir },
    );
    verifyInstalledManifest(smokeDir, options.expectedVersion);
    verifyInstalledExports(smokeDir);
    verifyInstalledCli(
      smokeDir,
      options.expectedVersion,
      options.allowUpstreamVersion,
    );
  } finally {
    tryRunCommand("git", ["update-ref", "-d", smokeRef], options.root);
    rmSync(smokeDir, { recursive: true, force: true });
  }
};
