import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
import { keptWorktree } from "./helpers/keptWorktree.js";

// An absorbed submodule (ADR 0026): a host repo that is a git submodule whose
// git dir git keeps inside its superproject's, so its `.git` is a file
// pointing at `<superproject>/.git/modules/<name>` with no `commondir`.
// Sandcastle treats it like any other host repo: worktrees are its own, host
// git is pinned to its git dir, a sandbox sees that git dir and never the
// superproject's, and the superproject is left alone.

type Mount = BindMountCreateOptions["mounts"][number];

const isWindows = process.platform === "win32";

/** Git config for the sandbox's own git: none of the repository's programs. */
const SANDBOX_GIT_ENV = {
  GIT_CONFIG_COUNT: "2",
  GIT_CONFIG_KEY_0: "core.hooksPath",
  GIT_CONFIG_VALUE_0: "/dev/null",
  GIT_CONFIG_KEY_1: "core.fsmonitor",
  GIT_CONFIG_VALUE_1: "false",
};

/** `child` is `parent` or inside it. */
const isInside = (child: string, parent: string): boolean =>
  child === parent || child.startsWith(`${parent}${path.sep}`);

/** A bind-mount provider that records the mounts of the sandbox it creates. */
const recordingProvider = () => {
  let recorded: readonly Mount[] = [];
  const provider = createBindMountSandboxProvider({
    name: "recording",
    create: async (options): Promise<BindMountSandboxHandle> => {
      recorded = options.mounts;
      return {
        worktreePath: options.worktreePath,
        exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
        copyFileIn: async () => undefined,
        copyFileOut: async () => undefined,
        close: async () => undefined,
      };
    },
  });
  const mounts = () => recorded;
  const readOnly = () =>
    new Set(
      mounts()
        .filter((m) => m.readonly === true)
        .map((m) => m.sandboxPath),
    );
  return { provider, mounts, readOnly };
};

describe.skipIf(isWindows)("an absorbed submodule as the host repo", () => {
  let root = "";
  let superRepo = "";
  let superGit = "";
  let sub = "";
  let gitDir = "";

  /** Plain git, as a user would run it. */
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

  /**
   * A sandbox whose agent commits `file` in its worktree, then finishes.
   * Everything it runs, the agent included, runs in the worktree on the host.
   */
  const committingSandbox = (file: string) =>
    createBindMountSandboxProvider({
      name: "committing",
      create: async (options): Promise<BindMountSandboxHandle> => {
        const hostWorktree = options.mounts[0]?.hostPath ?? "";
        const inSandbox = (command: string): string =>
          execFileSync("sh", ["-c", command], {
            cwd: hostWorktree,
            encoding: "utf8",
            env: { ...process.env, ...SANDBOX_GIT_ENV },
          });
        return {
          worktreePath: options.worktreePath,
          exec: async (command, execOptions) => {
            if (!command.startsWith("claude ")) {
              return { stdout: inSandbox(command), stderr: "", exitCode: 0 };
            }
            writeFileSync(path.join(hostWorktree, file), "agent\n");
            inSandbox("git commit -q -a -m 'agent work'");
            const done = JSON.stringify({
              type: "result",
              subtype: "success",
              result: "<promise>COMPLETE</promise>",
            });
            execOptions?.onLine?.(done);
            return { stdout: done, stderr: "", exitCode: 0 };
          },
          copyFileIn: async () => undefined,
          copyFileOut: async () => undefined,
          close: async () => undefined,
        };
      },
    });

  const addWorktree = async () =>
    createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: sub,
    });

  beforeEach(() => {
    root = realpathSync(
      mkdtempSync(path.join(tmpdir(), "e2e-absorbed-submodule-")),
    );
    superRepo = path.join(root, "super");
    superGit = path.join(superRepo, ".git");
    const source = path.join(root, "source");
    for (const dir of [superRepo, source]) {
      mkdirSync(dir);
      git(dir, "init", "-q", "-b", "main");
      writeFileSync(path.join(dir, "a.txt"), "a\n");
      git(dir, "add", ".");
      git(dir, "commit", "-q", "-m", "init");
    }
    // `git submodule add` absorbs the git dir into the superproject's.
    git(
      superRepo,
      "-c",
      "protocol.file.allow=always",
      "submodule",
      "add",
      "-q",
      source,
      "sub",
    );
    git(superRepo, "commit", "-q", "-m", "add sub");
    sub = path.join(superRepo, "sub");
    gitDir = path.join(superGit, "modules", "sub");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("is what the fixture says it is", () => {
    const dotGit = path.join(sub, ".git");
    expect(lstatSync(dotGit).isFile()).toBe(true);
    expect(readFileSync(dotGit, "utf8").trim()).toMatch(
      /^gitdir: .*[/\\]\.git[/\\]modules[/\\]sub$/u,
    );
    expect(exists(gitDir, "HEAD")).toBe(true);
    expect(exists(gitDir, "commondir")).toBe(false);
    expect(git(superRepo, "status", "--porcelain")).toBe("");
  });

  it("gets worktrees of its own, registered under its git dir", async () => {
    const superHead = git(superRepo, "rev-parse", "HEAD");
    const worktree = await addWorktree();
    try {
      expect(worktree.worktreePath).toBe(
        path.join(sub, ".sandcastle", "worktrees", "w"),
      );
      expect(
        readFileSync(path.join(worktree.worktreePath, ".git"), "utf8").trim(),
      ).toBe(`gitdir: ${path.join(gitDir, "worktrees", "w")}`);
      expect(
        git(worktree.worktreePath, "rev-parse", "--git-common-dir").trim(),
      ).toBe(gitDir);
    } finally {
      await worktree.close();
    }
    // The superproject's HEAD and index are as they were, and it has no
    // worktree of its own.
    expect(git(superRepo, "rev-parse", "HEAD")).toBe(superHead);
    expect(git(superRepo, "status", "--porcelain")).toBe("");
    expect(exists(superGit, "worktrees")).toBe(false);
  });

  it("reuses a worktree it made before", async () => {
    const first = await keptWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: sub,
    });
    const again = await addWorktree();
    try {
      expect(again.worktreePath).toBe(first);
    } finally {
      await again.close();
    }
  });

  it("finds the git dir of a submodule at a nested path, which git names after that path", async () => {
    // `.git/modules/repositories/deep`, not `.git/modules/deep`.
    git(
      superRepo,
      "-c",
      "protocol.file.allow=always",
      "submodule",
      "add",
      "-q",
      path.join(root, "source"),
      path.join("repositories", "deep"),
    );
    const nested = path.join(superRepo, "repositories", "deep");
    const nestedGitDir = path.join(superGit, "modules", "repositories", "deep");
    expect(readFileSync(path.join(nested, ".git"), "utf8").trim()).toMatch(
      /^gitdir: .*[/\\]\.git[/\\]modules[/\\]repositories[/\\]deep$/u,
    );

    const worktree = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: nested,
    });
    try {
      expect(
        readFileSync(path.join(worktree.worktreePath, ".git"), "utf8").trim(),
      ).toBe(`gitdir: ${path.join(nestedGitDir, "worktrees", "w")}`);
    } finally {
      await worktree.close();
    }
  });

  it("refuses a pointer that leads anywhere but a submodule's git dir", async () => {
    const pointer = path.join(sub, ".git");
    const real = readFileSync(pointer, "utf8");
    const refusal = /Refusing to run git on the host/u;
    const outside = path.join(root, "elsewhere", "modules", "x");
    mkdirSync(outside, { recursive: true });
    writeFileSync(path.join(outside, "HEAD"), "ref: refs/heads/main\n");
    mkdirSync(path.join(superGit, "modules", "empty"));
    const pointAt = (gitdir: string): void => {
      writeFileSync(pointer, `gitdir: ${gitdir}\n`);
    };
    try {
      // A `modules` dir outside any `.git`.
      pointAt(outside);
      await expect(addWorktree()).rejects.toThrow(refusal);
      // A module git dir with no `HEAD`.
      pointAt(path.join(superGit, "modules", "empty"));
      await expect(addWorktree()).rejects.toThrow(refusal);
      // The superproject's own `.git`.
      pointAt(superGit);
      await expect(addWorktree()).rejects.toThrow(refusal);
      // A `commondir` that leads to another repository.
      writeFileSync(path.join(gitDir, "commondir"), "../..\n");
      await expect(addWorktree()).rejects.toThrow(refusal);
    } finally {
      rmSync(path.join(gitDir, "commondir"), { force: true });
      writeFileSync(pointer, real);
    }
    const worktree = await addWorktree();
    await worktree.close();
  });

  it.skipIf(isWindows)(
    "gives a sandbox on a worktree the submodule's git dir, never the superproject's, with the control files read-only",
    async () => {
      const { provider, mounts, readOnly } = recordingProvider();
      const sandbox = await createSandbox({
        branch: "w",
        cwd: sub,
        sandbox: provider,
      });
      await sandbox.close();

      const workspace = mounts().find(
        (m) => m.hostPath === path.join(sub, ".sandcastle", "worktrees", "w"),
      )?.sandboxPath;
      expect(workspace).toBeDefined();
      expect(readOnly()).toStrictEqual(
        new Set([
          `${workspace}/.git`,
          path.join(gitDir, "commondir"),
          path.join(gitDir, "config"),
          path.join(gitDir, "config.worktree"),
          path.join(gitDir, "hooks"),
          path.join(gitDir, "info"),
          path.join(gitDir, "worktrees", "w", "commondir"),
          path.join(gitDir, "worktrees", "w", "config.worktree"),
          path.join(gitDir, "worktrees", "w", "gitdir"),
        ]),
      );
      // Every mount is the checkout, something in it, or the submodule's git
      // dir (plus the container-sandbox temp rewrite of the worktree's own
      // `gitdir`): the superproject's own `.git` never reaches the sandbox.
      const gitdirMount = path.join(gitDir, "worktrees", "w", "gitdir");
      const outside = mounts()
        .filter((m) => outsideBoth(m, sub, gitDir))
        .filter((m) => !isWorktreeGitdirRewrite(m, gitdirMount));
      expect(outside.map((m) => m.hostPath)).toStrictEqual([]);
    },
  );

  it.skipIf(isWindows)(
    "merges an agent's commit back to the submodule's HEAD, and leaves the superproject to its user",
    async () => {
      const superHead = git(superRepo, "rev-parse", "HEAD");
      const result = await run({
        agent: claudeCode("claude-opus-5-5", { captureSessions: false }),
        sandbox: committingSandbox("a.txt"),
        cwd: sub,
        prompt: "Change a.txt.",
        branchStrategy: { type: "merge-to-head" },
        logging: { type: "file", path: path.join(root, "run.log") },
      });
      expect({
        commits: result.commits.length,
        submoduleHead: git(sub, "log", "-1", "--format=%s").trim(),
        superHead: git(superRepo, "rev-parse", "HEAD"),
        superStaged: git(superRepo, "diff", "--cached", "--name-only").trim(),
        // The superproject sees its submodule move, as after a commit by hand.
        superStatus: git(superRepo, "status", "--porcelain").split("\n"),
      }).toStrictEqual({
        commits: 1,
        submoduleHead: "agent work",
        superHead,
        superStaged: "",
        superStatus: [" M sub", ""],
      });
    },
  );

  it.skipIf(isWindows)(
    "runs in the checkout itself under the head strategy, and keeps doing so once its git dir's commondir is covered",
    async () => {
      const { provider, mounts, readOnly } = recordingProvider();
      const agent = () =>
        claudeCode("claude-opus-5-5", { captureSessions: false });
      const logging = () =>
        ({ type: "file", path: path.join(root, "run.log") }) as const;
      await run({
        agent: agent(),
        sandbox: provider,
        cwd: sub,
        prompt: "Finish the task.",
        logging: logging(),
      });

      // The checkout is mounted where the sandbox keeps it, its pointer file
      // read-only there, and the git dir's control files read-only at their
      // host paths. Nothing of the superproject's own `.git` is mounted.
      const checkout = mounts().find((m) => m.hostPath === sub)?.sandboxPath;
      expect(checkout).toBe("/home/agent/workspace");
      const protectedPaths = readOnly();
      expect(protectedPaths.has(`${checkout}/.git`)).toBe(true);
      for (const name of ["config", "hooks", "info", "commondir"]) {
        expect(protectedPaths.has(path.join(gitDir, name))).toBe(true);
      }
      const superOnly = mounts().filter((m) =>
        superprojectOwn(m, superGit, gitDir),
      );
      expect(superOnly.map((m) => m.hostPath)).toStrictEqual([]);

      // Covering the common dir gave it a `commondir` naming itself. The
      // checkout still reads as an absorbed submodule.
      expect(readFileSync(path.join(gitDir, "commondir"), "utf8")).toBe("./\n");
      const worktree = await addWorktree();
      await worktree.close();

      const result = await run({
        agent: agent(),
        sandbox: committingSandbox("a.txt"),
        cwd: sub,
        prompt: "Change a.txt.",
        logging: logging(),
      });
      expect(result.commits).toHaveLength(1);
      expect(git(sub, "log", "-1", "--format=%s").trim()).toBe("agent work");
    },
  );
});

/** A mount that is neither the checkout nor something in the submodule's git dir. */
const outsideBoth = (m: Mount, checkout: string, gitDir: string): boolean =>
  !isInside(m.hostPath, checkout) && !isInside(m.hostPath, gitDir);

/** The temp `gitdir` rewrite a container sandbox mounts for the worktree's own record. */
const isWorktreeGitdirRewrite = (m: Mount, sandboxPath: string): boolean =>
  m.readonly === true &&
  m.sandboxPath === sandboxPath &&
  path.basename(path.dirname(m.hostPath)).startsWith("sandcastle-records-");

/** A mount in the superproject's `.git` that is not in the submodule's git dir. */
const superprojectOwn = (m: Mount, superGit: string, gitDir: string): boolean =>
  isInside(m.hostPath, superGit) && !isInside(m.hostPath, gitDir);

const exists = (...parts: string[]): boolean => {
  try {
    lstatSync(path.join(...parts));
    return true;
  } catch {
    return false;
  }
};
