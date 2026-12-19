import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  BindMountCreateOptions,
  BindMountSandboxHandle,
} from "@ai-hero/sandcastle";
import {
  claudeCode,
  createBindMountSandboxProvider,
  createSandbox,
  createWorktree,
  run,
} from "@ai-hero/sandcastle";
import { bwrap } from "@ai-hero/sandcastle/sandboxes/bwrap";

type Mount = BindMountCreateOptions["mounts"][number];

const isWindows = process.platform === "win32";
const isLinux = process.platform === "linux";

const hasWorkingBwrap = (): boolean => {
  if (!isLinux) {
    return false;
  }
  const result = spawnSync("bwrap", ["--ro-bind", "/", "/", "true"], {
    stdio: "ignore",
  });
  return result.status === 0;
};

const writeScript = (file: string, body: string): void => {
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o755);
};

const readOnlyTargets = (mounts: readonly Mount[]): Set<string> =>
  new Set(mounts.filter((m) => m.readonly === true).map((m) => m.sandboxPath));

const firstMounts = (recorded: readonly Mount[][]): readonly Mount[] =>
  recorded[0] ?? [];

const hostMountsIn = (
  mounts: readonly Mount[],
  paths: readonly string[],
): readonly Mount[] => mounts.filter((m) => paths.includes(m.hostPath));

const hasIdentityMount = (mounts: readonly Mount[], target: string): boolean =>
  mounts.some((m) => m.hostPath === target && m.sandboxPath === target);

/** A bind-mount provider that records mounts and optionally finishes an agent run. */
const recordingProvider = (opts?: {
  readonly commitFile?: string;
  readonly complete?: boolean;
}) => {
  const recorded: Mount[][] = [];
  const provider = createBindMountSandboxProvider({
    name: "recording",
    create: async (options): Promise<BindMountSandboxHandle> => {
      recorded.push([...options.mounts]);
      const hostWorktree = options.mounts[0]?.hostPath ?? "";
      return {
        worktreePath: options.worktreePath,
        exec: async (command, execOptions) => {
          if (opts?.commitFile !== undefined && command.startsWith("claude ")) {
            writeFileSync(path.join(hostWorktree, opts.commitFile), "agent\n");
            execFileSync("git", ["commit", "-q", "-a", "-m", "agent work"], {
              cwd: hostWorktree,
              stdio: "ignore",
            });
          }
          if (opts?.complete === true && command.startsWith("claude ")) {
            const done = JSON.stringify({
              type: "result",
              subtype: "success",
              result: "<promise>COMPLETE</promise>",
            });
            execOptions?.onLine?.(done);
            return { stdout: done, stderr: "", exitCode: 0 };
          }
          if (!command.startsWith("claude ")) {
            const stdout = execFileSync("sh", ["-c", command], {
              cwd: hostWorktree,
              encoding: "utf8",
            });
            return { stdout, stderr: "", exitCode: 0 };
          }
          return { stdout: "", stderr: "", exitCode: 0 };
        },
        copyFileIn: async () => undefined,
        copyFileOut: async () => undefined,
        close: async () => undefined,
      };
    },
  });
  return { provider, recorded };
};

describe("a sandbox started from a git submodule", () => {
  let root = "";
  let superRepo = "";
  let submodule = "";
  let moduleGitDir = "";
  let markers = "";

  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

  const touch = (name: string): string => `touch '${path.join(markers, name)}'`;
  const fired = (): Set<string> => new Set(readdirSync(markers));

  beforeEach(() => {
    root = realpathSync.native(
      mkdtempSync(path.join(tmpdir(), "e2e-submodule-")),
    );
    const origin = path.join(root, "origin");
    superRepo = path.join(root, "super");
    markers = path.join(root, "markers");
    mkdirSync(origin);
    mkdirSync(superRepo);
    mkdirSync(markers);

    const globalConfig = path.join(root, "global.gitconfig");
    writeFileSync(globalConfig, "[user]\n\temail = t@t\n\tname = T\n");
    vi.stubEnv("GIT_CONFIG_GLOBAL", globalConfig);

    git(origin, "init", "-q", "-b", "main");
    writeFileSync(path.join(origin, "a.txt"), "a\n");
    git(origin, "add", ".");
    git(origin, "commit", "-q", "-m", "init submodule");

    git(superRepo, "init", "-q", "-b", "main");
    git(
      superRepo,
      "-c",
      "protocol.file.allow=always",
      "submodule",
      "add",
      "-q",
      origin,
      "sub/repo",
    );
    git(superRepo, "commit", "-q", "-m", "add submodule");

    submodule = path.join(superRepo, "sub", "repo");
    moduleGitDir = path.join(superRepo, ".git", "modules", "sub", "repo");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it("creates, reuses, and closes a worktree across first and second runs", async () => {
    const commondirFile = path.join(moduleGitDir, "commondir");
    expect(existsSync(commondirFile)).toBe(false);

    // First run: submodule git dir has no commondir file yet.
    const first = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: submodule,
    });
    // Dirty the worktree so close() keeps it for reuse.
    writeFileSync(path.join(first.worktreePath, "a.txt"), "changed\n");
    await first.close();

    // Simulate protectGitControlFiles() writing ./\n on a bind-mount run.
    writeFileSync(commondirFile, "./\n");

    // Second run: submodule git dir now has commondir pointing at itself.
    const reused = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: submodule,
    });
    await reused.close();

    expect(reused.worktreePath).toBe(
      path.join(submodule, ".sandcastle", "worktrees", "w"),
    );
  });

  it.skipIf(isWindows)(
    "mounts only the submodule git dir and protects its control files in createSandbox()",
    async () => {
      const { provider, recorded } = recordingProvider();
      const sandbox = await createSandbox({
        branch: "w",
        cwd: submodule,
        sandbox: provider,
      });
      await sandbox.close();

      expect(recorded).toHaveLength(1);
      const mounts = firstMounts(recorded);
      const hostDotGit = path.join(submodule, ".git");
      const superGitDir = path.join(superRepo, ".git");
      const modulesDir = path.join(superGitDir, "modules");

      expect(
        hostMountsIn(mounts, [hostDotGit, superGitDir, modulesDir]),
      ).toStrictEqual([]);

      expect(hasIdentityMount(mounts, moduleGitDir)).toBe(true);

      const workspace = mounts.find(
        (m) =>
          m.hostPath === path.join(submodule, ".sandcastle", "worktrees", "w"),
      )?.sandboxPath;
      expect(readOnlyTargets(mounts)).toStrictEqual(
        new Set([
          `${workspace}/.git`,
          path.join(moduleGitDir, "commondir"),
          path.join(moduleGitDir, "config"),
          path.join(moduleGitDir, "config.worktree"),
          path.join(moduleGitDir, "hooks"),
          path.join(moduleGitDir, "info"),
          path.join(moduleGitDir, "worktrees", "w", "commondir"),
          path.join(moduleGitDir, "worktrees", "w", "config.worktree"),
          path.join(moduleGitDir, "worktrees", "w", "gitdir"),
        ]),
      );
    },
  );

  it.skipIf(isWindows)(
    "runs merge-to-head inside a submodule and mounts only the submodule git dir",
    async () => {
      const { provider, recorded } = recordingProvider({
        commitFile: "a.txt",
        complete: true,
      });
      const result = await run({
        agent: claudeCode("claude-opus-5-5", { captureSessions: false }),
        sandbox: provider,
        cwd: submodule,
        prompt: "Update a.txt.",
        branchStrategy: { type: "merge-to-head" },
        logging: { type: "file", path: path.join(root, "run.log") },
      });

      const mounts = firstMounts(recorded);
      expect({
        commits: result.commits.length,
        head: git(submodule, "log", "-1", "--format=%s").trim(),
        mountsSuperGit: hostMountsIn(mounts, [
          path.join(superRepo, ".git"),
          path.join(superRepo, ".git", "modules"),
        ]),
        mountsModuleGit: hasIdentityMount(mounts, moduleGitDir),
      }).toStrictEqual({
        commits: 1,
        head: "agent work",
        mountsSuperGit: [],
        mountsModuleGit: true,
      });
    },
  );

  it.skipIf(isWindows)(
    "protects the submodule git dir control files in head mode before commondir exists",
    async () => {
      expect(existsSync(path.join(moduleGitDir, "commondir"))).toBe(false);

      const { provider, recorded } = recordingProvider({ complete: true });
      await run({
        agent: claudeCode("claude-opus-5-5", { captureSessions: false }),
        sandbox: provider,
        cwd: submodule,
        prompt: "Finish.",
        branchStrategy: { type: "head" },
        logging: { type: "file", path: path.join(root, "run.log") },
      });

      const mounts = firstMounts(recorded);
      const workspace = mounts.find(
        (m) => m.hostPath === submodule,
      )?.sandboxPath;
      expect(readOnlyTargets(mounts)).toStrictEqual(
        new Set([
          `${workspace}/.git`,
          path.join(submodule, ".git"),
          path.join(moduleGitDir, "commondir"),
          path.join(moduleGitDir, "config"),
          path.join(moduleGitDir, "config.worktree"),
          path.join(moduleGitDir, "hooks"),
          path.join(moduleGitDir, "info"),
        ]),
      );
      expect(readFileSync(path.join(moduleGitDir, "commondir"), "utf8")).toBe(
        "./\n",
      );
    },
  );

  it.skipIf(isWindows)(
    "never runs planted hooks or fsmonitor on the host inside a submodule",
    async () => {
      git(
        submodule,
        "config",
        "core.fsmonitor",
        `${touch("fsmonitor")}; false`,
      );
      for (const hook of ["pre-commit", "post-checkout", "post-merge"]) {
        writeScript(path.join(moduleGitDir, "hooks", hook), touch("hook"));
      }

      const worktree = await createWorktree({
        branchStrategy: { type: "branch", branch: "w" },
        cwd: submodule,
      });
      await worktree.close();

      expect(fired()).toStrictEqual(new Set());
    },
  );

  it.skipIf(isWindows)(
    "still refuses a managed worktree redirected to a standalone fake git dir",
    async () => {
      const worktreePath = path.join(
        submodule,
        ".sandcastle",
        "worktrees",
        "w",
      );
      git(submodule, "worktree", "add", "-q", "-b", "w", worktreePath);

      const fake = path.join(root, "fake");
      mkdirSync(fake);
      git(fake, "init", "-q");
      git(fake, "config", "core.fsmonitor", `${touch("redirect")}; false`);
      writeFileSync(
        path.join(worktreePath, ".git"),
        `gitdir: ${path.join(fake, ".git")}\n`,
      );

      await expect(
        createWorktree({
          branchStrategy: { type: "branch", branch: "w" },
          cwd: submodule,
        }),
      ).rejects.toThrow(/Refusing to run git on the host/u);
      expect(fired()).toStrictEqual(new Set());
    },
  );

  it.skipIf(!hasWorkingBwrap())(
    "runs git status inside a real bwrap() sandbox for a submodule",
    async () => {
      const sandbox = await createSandbox({
        branch: "w",
        cwd: submodule,
        sandbox: bwrap(),
      });
      try {
        const result = await sandbox.exec("git status --porcelain");
        expect(result.exitCode).toBe(0);
      } finally {
        await sandbox.close();
      }
    },
  );
});
