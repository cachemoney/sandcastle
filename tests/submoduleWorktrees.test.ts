import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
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

// A host repo that contains submodules (ADR 0029). `git worktree add` gives a
// worktree each submodule's entry and an empty directory. Sandcastle checks
// each submodule the host repo has checked out into the worktree as a linked
// worktree of the submodule's own git dir, at the commit the host repo pins,
// tells `git submodule update` in the worktree to skip it, mounts its git
// files read-only, and rescues its commits before the worktree goes.

type Mount = BindMountCreateOptions["mounts"][number];

const isWindows = process.platform === "win32";

/** A temp `gitdir` rewrite a non-native bind-mount sandbox mounts under `sandcastle-records-*`. */
const isWorktreeGitdirRewrite = (m: Mount, sandboxPath: string): boolean =>
  m.readonly === true &&
  m.sandboxPath === sandboxPath &&
  m.hostPath
    .split(path.sep)
    .some((seg) => seg.startsWith("sandcastle-records-"));

const isAnyGitdirRewrite = (
  m: Mount,
  sandboxPaths: readonly string[],
): boolean => sandboxPaths.some((p) => isWorktreeGitdirRewrite(m, p));

const readMountFile = (mount: Mount | undefined): string => {
  if (mount === undefined) {
    throw new Error("Expected mount to be defined");
  }
  return readFileSync(mount.hostPath, "utf8");
};

const hostPathOfMount = (mount: Mount | undefined): string => {
  if (mount === undefined) {
    throw new Error("Expected mount to be defined");
  }
  return mount.hostPath;
};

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
  const readOnly = () =>
    new Set(
      recorded.filter((m) => m.readonly === true).map((m) => m.sandboxPath),
    );
  return { provider, mounts: () => recorded, readOnly };
};

/**
 * A sandbox whose agent commits inside the submodule worktree, then pins
 * that commit in the worktree around it, then finishes. Everything it runs,
 * the agent included, runs in the worktree on the host.
 */
const committingInSubmodule = () =>
  createBindMountSandboxProvider({
    name: "committing",
    create: async (options): Promise<BindMountSandboxHandle> => {
      const inWorktree = (command: string): string =>
        execFileSync("sh", ["-c", command], {
          cwd: options.mounts[0]?.hostPath ?? "",
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        });
      return {
        worktreePath: options.worktreePath,
        exec: async (command, execOptions) => {
          if (!command.startsWith("claude ")) {
            return { stdout: inWorktree(command), stderr: "", exitCode: 0 };
          }
          inWorktree(
            "echo b >repos/sub/b.txt && git -C repos/sub add . && " +
              "git -C repos/sub commit -q -m 'agent work' && " +
              "git add repos/sub && git commit -q -m 'pin the submodule'",
          );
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

/** `child` is `parent` or inside it. */
const isInside = (child: string, parent: string): boolean =>
  child === parent || child.startsWith(`${parent}${path.sep}`);

describe.skipIf(isWindows)("a host repo that contains submodules", () => {
  let root = "";
  let repo = "";
  let gitDir = "";
  let pinned = "";

  /** Plain git, as a user would run it. */
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

  const worktreeOf = (branch: string) =>
    path.join(repo, ".sandcastle", "worktrees", branch);

  /** The submodule's checkout inside the worktree Sandcastle makes for `branch`. */
  const checkoutIn = (branch: string) =>
    path.join(worktreeOf(branch), "repos", "sub");

  /** The records git keeps of the submodule's linked worktrees. */
  const submoduleWorktrees = () =>
    git(path.join(repo, "repos", "sub"), "worktree", "list", "--porcelain")
      .split("\n")
      .filter((line) => line.startsWith("worktree "))
      .map((line) => line.slice("worktree ".length));

  beforeEach(() => {
    root = realpathSync(
      mkdtempSync(path.join(tmpdir(), "e2e-submodule-worktrees-")),
    );
    repo = path.join(root, "repo");
    const source = path.join(root, "source");
    for (const dir of [repo, source]) {
      mkdirSync(dir);
      git(dir, "init", "-q", "-b", "main");
      writeFileSync(path.join(dir, "a.txt"), "a\n");
      git(dir, "add", ".");
      git(dir, "commit", "-q", "-m", "init");
    }
    // A submodule at a nested path: git keeps its git dir under the repo's.
    git(
      repo,
      "-c",
      "protocol.file.allow=always",
      "submodule",
      "add",
      "-q",
      source,
      "repos/sub",
    );
    git(repo, "commit", "-q", "-m", "add sub");
    gitDir = path.join(repo, ".git", "modules", "repos", "sub");
    pinned = git(repo, "rev-parse", "HEAD:repos/sub").trim();
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("is what the fixture says it is", () => {
    expect(readFileSync(path.join(repo, "repos", "sub", ".git"), "utf8")).toBe(
      "gitdir: ../../.git/modules/repos/sub\n",
    );
    // Git lists an absorbed submodule's main worktree by its git dir.
    expect(submoduleWorktrees()).toStrictEqual([gitDir]);
  });

  it("checks each submodule out into a new worktree at its pinned commit", async () => {
    const { provider } = recordingProvider();
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: provider,
    });
    try {
      const checkout = checkoutIn("w");
      expect(git(checkout, "rev-parse", "HEAD").trim()).toBe(pinned);
      // A linked worktree of the submodule's git dir, with an admin dir of its own.
      expect(readFileSync(path.join(checkout, ".git"), "utf8")).toBe(
        `gitdir: ${path.join(gitDir, "worktrees", "sub")}\n`,
      );
      expect(git(checkout, "rev-parse", "--git-common-dir").trim()).toBe(
        realpathSync(gitDir),
      );
      // So the worktree is clean, and the host repo's checkout is as it was.
      expect(git(worktreeOf("w"), "status", "--porcelain").trim()).toBe("");
      expect(
        git(path.join(repo, "repos", "sub"), "rev-parse", "HEAD").trim(),
      ).toBe(pinned);
      expect(
        git(path.join(repo, "repos", "sub"), "status", "--porcelain").trim(),
      ).toBe("");
    } finally {
      await sandbox.close();
    }
  });

  it("tells git submodule update in the worktree to skip them", async () => {
    const { provider } = recordingProvider();
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: provider,
    });
    try {
      const worktree = worktreeOf("w");
      expect(
        git(repo, "config", "--get", "extensions.worktreeConfig").trim(),
      ).toBe("true");
      // In the worktree's own config, which Sandcastle mounts read-only.
      expect(
        readFileSync(
          path.join(repo, ".git", "worktrees", "w", "config.worktree"),
          "utf8",
        ),
      ).toBe('[submodule "repos/sub"]\n\tupdate = none\n');
      // So it changes nothing: not the shared git dir the host repo's checkout depends on,
      // nor the checkout in the worktree. (It exits 0; its notice goes to stderr.)
      const config = path.join(gitDir, "config");
      const before = readFileSync(config, "utf8");
      git(
        worktree,
        "-c",
        "protocol.file.allow=always",
        "submodule",
        "update",
        "--init",
      );
      expect(readFileSync(config, "utf8")).toBe(before);
      expect(readFileSync(path.join(checkoutIn("w"), ".git"), "utf8")).toBe(
        `gitdir: ${path.join(gitDir, "worktrees", "sub")}\n`,
      );
      expect(git(checkoutIn("w"), "rev-parse", "HEAD").trim()).toBe(pinned);
      expect(
        git(path.join(repo, "repos", "sub"), "status", "--porcelain").trim(),
      ).toBe("");
    } finally {
      await sandbox.close();
    }
  });

  it("forgets each submodule worktree with the worktree", async () => {
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      expect(submoduleWorktrees()).toStrictEqual([
        gitDir,
        realpathSync(checkoutIn("w")),
      ]);
    } finally {
      await sandbox.close();
    }
    // Nothing is left in the submodule's git dir for git to prune.
    expect(submoduleWorktrees()).toStrictEqual([gitDir]);
    expect(readdirSync(path.join(gitDir, "worktrees"))).toStrictEqual([]);
    // And the next run on the branch gets a checkout of its own again.
    const again = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      expect(git(checkoutIn("w"), "rev-parse", "HEAD").trim()).toBe(pinned);
    } finally {
      await again.close();
    }
  });

  it("keeps the commits only a submodule worktree held once the worktree is gone", async () => {
    // A status that hides the submodule is the one case where the worktree
    // goes while its submodule worktree is ahead of the pinned commit.
    git(repo, "config", "submodule.repos/sub.ignore", "all");
    const worktree = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: repo,
    });
    const checkout = path.join(worktree.worktreePath, "repos", "sub");
    writeFileSync(path.join(checkout, "b.txt"), "b\n");
    git(checkout, "add", ".");
    git(checkout, "commit", "-q", "-m", "submodule work");
    const made = git(checkout, "rev-parse", "HEAD").trim();
    expect(git(worktree.worktreePath, "status", "--porcelain").trim()).toBe("");

    const closed = await worktree.close();
    expect(closed.preservedWorktreePath).toBeUndefined();

    const sub = path.join(repo, "repos", "sub");
    const kept = git(sub, "branch", "--list", "sandcastle/submodule/*");
    expect(kept.trim()).toBe("sandcastle/submodule/repos-sub/w");
    expect(
      git(sub, "rev-parse", "sandcastle/submodule/repos-sub/w").trim(),
    ).toBe(made);
    expect(submoduleWorktrees()).toStrictEqual([gitDir]);
  });

  it("keeps the worktree when a submodule worktree has uncommitted changes", async () => {
    git(repo, "config", "submodule.repos/sub.ignore", "all");
    const worktree = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      cwd: repo,
    });
    const checkout = path.join(worktree.worktreePath, "repos", "sub");
    writeFileSync(path.join(checkout, "uncommitted.txt"), "work\n");
    expect(git(worktree.worktreePath, "status", "--porcelain").trim()).toBe("");

    const closed = await worktree.close();
    expect(closed.preservedWorktreePath).toBe(worktree.worktreePath);

    expect(existsSync(path.join(checkout, "uncommitted.txt"))).toBe(true);
    expect(git(checkout, "rev-parse", "HEAD").trim()).toBe(pinned);
  });

  describe("a reused worktree", () => {
    /** A worktree left in place for the next run on its branch to reuse. */
    const reusable = async () => ({
      worktreePath: await keptWorktree({
        branchStrategy: { type: "branch", branch: "w" },
        cwd: repo,
      }),
    });

    /** A second commit in the submodule, on its branch in the host repo's checkout. */
    const anotherCommit = () => {
      const sub = path.join(repo, "repos", "sub");
      git(sub, "commit", "-q", "--allow-empty", "-m", "another commit");
      return git(sub, "rev-parse", "HEAD").trim();
    };

    it("moves a clean submodule worktree back to the pinned commit", async () => {
      const worktree = await reusable();
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      const other = anotherCommit();
      git(checkout, "checkout", "-q", "--detach", other);
      expect(git(checkout, "rev-parse", "HEAD").trim()).toBe(other);

      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      try {
        expect(git(checkout, "rev-parse", "HEAD").trim()).toBe(pinned);
      } finally {
        await sandbox.close();
      }
    });

    it("leaves a dirty submodule worktree where it is", async () => {
      const worktree = await reusable();
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      const other = anotherCommit();
      git(checkout, "checkout", "-q", "--detach", other);
      writeFileSync(path.join(checkout, "uncommitted.txt"), "work\n");

      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      try {
        expect(git(checkout, "rev-parse", "HEAD").trim()).toBe(other);
        expect(existsSync(path.join(checkout, "uncommitted.txt"))).toBe(true);
      } finally {
        await sandbox.close();
      }
      // The worktree stays: its submodule has work in it.
      expect(existsSync(path.join(checkout, "uncommitted.txt"))).toBe(true);
      void worktree;
    });

    it("replaces a checkout of the pinned commit that is not a submodule worktree", async () => {
      const worktree = await reusable();
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      git(
        path.join(repo, "repos", "sub"),
        "worktree",
        "remove",
        "--force",
        checkout,
      );
      git(repo, "clone", "-q", path.join(root, "source"), checkout);
      expect(existsSync(path.join(checkout, ".git", "config"))).toBe(true);

      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      try {
        expect(readFileSync(path.join(checkout, ".git"), "utf8")).toBe(
          `gitdir: ${path.join(gitDir, "worktrees", "sub")}\n`,
        );
      } finally {
        await sandbox.close();
      }
    });

    it("refuses to replace one that holds anything else", async () => {
      const worktree = await reusable();
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      git(
        path.join(repo, "repos", "sub"),
        "worktree",
        "remove",
        "--force",
        checkout,
      );
      git(repo, "clone", "-q", path.join(root, "source"), checkout);
      writeFileSync(path.join(checkout, "uncommitted.txt"), "work\n");

      await expect(
        createSandbox({
          branch: "w",
          cwd: repo,
          sandbox: recordingProvider().provider,
        }),
      ).rejects.toThrow("holds more than the commit the worktree pins");
      expect(existsSync(path.join(checkout, "uncommitted.txt"))).toBe(true);
    });

    it("refuses to replace a repository of its own that holds more than its checkout", async () => {
      const worktree = await reusable();
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      git(
        path.join(repo, "repos", "sub"),
        "worktree",
        "remove",
        "--force",
        checkout,
      );
      git(repo, "clone", "-q", path.join(root, "source"), checkout);
      // Clean, at the pinned commit, with work on a branch of its own.
      git(checkout, "checkout", "-q", "-b", "wip");
      git(checkout, "commit", "-q", "--allow-empty", "-m", "work in the clone");

      await expect(
        createSandbox({
          branch: "w",
          cwd: repo,
          sandbox: recordingProvider().provider,
        }),
      ).rejects.toThrow("holds more than the commit the worktree pins");
      expect(git(checkout, "rev-parse", "wip").trim()).not.toBe(pinned);
    });

    it("keeps a reused worktree with uncommitted changes when the sandbox can't start", async () => {
      const worktree = await reusable();
      const file = path.join(worktree.worktreePath, "uncommitted.txt");
      writeFileSync(file, "work\n");
      const failing = createBindMountSandboxProvider({
        name: "failing",
        create: async () => {
          throw new Error("the image is missing");
        },
      });

      await expect(
        createSandbox({ branch: "w", cwd: repo, sandbox: failing }),
      ).rejects.toThrow("the image is missing");
      expect(existsSync(file)).toBe(true);
    });
  });

  it("leaves a submodule to the agent when the host repo doesn't have it checked out", async () => {
    git(repo, "submodule", "deinit", "-f", "repos/sub");
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      const checkout = checkoutIn("w");
      expect(readdirSync(checkout)).toStrictEqual([]);
      expect(git(worktreeOf("w"), "status", "--porcelain").trim()).toBe("");
    } finally {
      await sandbox.close();
    }
  });

  it("leaves a submodule to the agent when its git dir lacks the pinned commit", async () => {
    const missing = "0123456789123456789012345678901234567890";
    git(repo, "update-index", "--cacheinfo", `160000,${missing},repos/sub`);
    git(repo, "commit", "-q", "-m", "pin a commit the submodule lacks");
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      const checkout = checkoutIn("w");
      expect(readdirSync(checkout)).toStrictEqual([]);
      expect(git(checkoutIn("w"), "rev-parse", "HEAD").trim()).not.toBe(
        missing,
      );
    } finally {
      await sandbox.close();
    }
  });

  describe("at the start of a run", () => {
    it("prunes the record a removed worktree left in a submodule, keeping the commits only it held", async () => {
      const worktree = await createWorktree({
        branchStrategy: { type: "branch", branch: "w" },
        cwd: repo,
      });
      const checkout = path.join(worktree.worktreePath, "repos", "sub");
      writeFileSync(path.join(checkout, "b.txt"), "b\n");
      git(checkout, "add", ".");
      git(checkout, "commit", "-q", "-m", "submodule work");
      const made = git(checkout, "rev-parse", "HEAD").trim();
      // Removed by hand, as someone cleaning up does: its submodule worktree's record stays behind.
      git(repo, "worktree", "remove", "--force", worktree.worktreePath);
      expect(submoduleWorktrees()).toStrictEqual([gitDir, checkout]);

      const sandbox = await createSandbox({
        branch: "v",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      await sandbox.close();

      const sub = path.join(repo, "repos", "sub");
      expect(submoduleWorktrees()).toStrictEqual([gitDir]);
      expect(
        git(sub, "branch", "--list", "sandcastle/submodule/*").trim(),
      ).toBe("sandcastle/submodule/repos-sub/sub");
      expect(
        git(sub, "rev-parse", "sandcastle/submodule/repos-sub/sub").trim(),
      ).toBe(made);
    });

    it("points the submodule's core.worktree back at its checkout when it names a deleted directory", async () => {
      // What `git submodule update` in a since-deleted worktree leaves: git refuses every command in the checkout.
      const sub = path.join(repo, "repos", "sub");
      git(
        sub,
        "config",
        "core.worktree",
        path.join(root, "deleted", "repos", "sub"),
      );
      expect(() =>
        execFileSync("git", ["status"], {
          cwd: sub,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        }),
      ).toThrow(/Invalid path|cannot chdir/u);

      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      await sandbox.close();

      expect(git(sub, "status", "--porcelain").trim()).toBe("");
      expect(git(sub, "config", "--get", "core.worktree").trim()).toBe(
        "../../../../repos/sub",
      );
      expect(git(sub, "rev-parse", "HEAD").trim()).toBe(pinned);
    });

    it("leaves a core.worktree that names the checkout alone", async () => {
      const before = readFileSync(path.join(gitDir, "config"), "utf8");
      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      await sandbox.close();
      expect(readFileSync(path.join(gitDir, "config"), "utf8")).toBe(before);
    });
  });

  it("runs an agent in a submodule worktree; its commit is in the submodule's git dir once merged", async () => {
    const result = await run({
      agent: claudeCode("claude-opus-5-5", { captureSessions: false }),
      sandbox: committingInSubmodule(),
      cwd: repo,
      prompt: "Work in the submodule.",
      branchStrategy: { type: "merge-to-head" },
      logging: { type: "file", path: path.join(root, "run.log") },
    });

    const sub = path.join(repo, "repos", "sub");
    const pin = git(repo, "rev-parse", "HEAD:repos/sub").trim();
    expect(result.commits).toHaveLength(1);
    // The commit is in the submodule's git dir, which its checkout in the host repo shares.
    expect(git(sub, "log", "-1", "--format=%s", pin).trim()).toBe("agent work");
    // That checkout lags the new pinned commit, as after any merge that moves a gitlink, until it is moved.
    expect(git(sub, "rev-parse", "HEAD").trim()).toBe(pinned);
    git(sub, "merge", "-q", "--ff-only", pin);
    expect(git(sub, "log", "-1", "--format=%s").trim()).toBe("agent work");
    expect(submoduleWorktrees()).toStrictEqual([gitDir]);
  });

  it("copies into a submodule worktree after checking it out", async () => {
    const ignored = path.join(repo, "repos", "sub", "ignored");
    mkdirSync(ignored);
    writeFileSync(path.join(ignored, "cache.txt"), "cached\n");
    const worktree = await createWorktree({
      branchStrategy: { type: "branch", branch: "w" },
      copyToWorktree: ["repos/sub/ignored"],
      cwd: repo,
    });
    try {
      expect(
        readFileSync(
          path.join(
            worktree.worktreePath,
            "repos",
            "sub",
            "ignored",
            "cache.txt",
          ),
          "utf8",
        ),
      ).toBe("cached\n");
    } finally {
      await worktree.close();
    }
  });

  it("leaves a submodule's own submodule to the agent", async () => {
    const inner = path.join(root, "inner");
    mkdirSync(inner);
    git(inner, "init", "-q", "-b", "main");
    writeFileSync(path.join(inner, "i.txt"), "i\n");
    git(inner, "add", ".");
    git(inner, "commit", "-q", "-m", "init");
    const source = path.join(root, "source");
    git(
      source,
      "-c",
      "protocol.file.allow=always",
      "submodule",
      "add",
      "-q",
      inner,
      "inner",
    );
    git(source, "commit", "-q", "-m", "add inner");
    const sub = path.join(repo, "repos", "sub");
    git(sub, "fetch", "-q", source, "main");
    git(sub, "checkout", "-q", "--detach", "FETCH_HEAD");
    git(repo, "add", "repos/sub");
    git(repo, "commit", "-q", "-m", "move the pin");

    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      expect(readdirSync(path.join(checkoutIn("w"), "inner"))).toStrictEqual(
        [],
      );
      expect(git(worktreeOf("w"), "status", "--porcelain").trim()).toBe("");
    } finally {
      await sandbox.close();
    }
  });

  it("writes no mark for a submodule that .gitmodules doesn't name", async () => {
    git(
      repo,
      "config",
      "-f",
      ".gitmodules",
      "--remove-section",
      "submodule.repos/sub",
    );
    git(repo, "commit", "-q", "-am", "stop naming the submodule");
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: recordingProvider().provider,
    });
    try {
      // Checked out all the same, since the host repo has it.
      expect(git(checkoutIn("w"), "rev-parse", "HEAD").trim()).toBe(pinned);
      expect(
        readFileSync(
          path.join(repo, ".git", "worktrees", "w", "config.worktree"),
          "utf8",
        ),
      ).toBe("");
    } finally {
      await sandbox.close();
    }
  });

  describe("the mounts a bind-mount sandbox starts with", () => {
    /** The git files of a submodule checkout at `checkout` that the host's git reads. */
    const controlFilesOf = (checkout: string) => [
      `${checkout}/.git`,
      path.join(gitDir, "commondir"),
      path.join(gitDir, "config"),
      path.join(gitDir, "config.worktree"),
      path.join(gitDir, "hooks"),
      path.join(gitDir, "info"),
    ];

    it("cover the git files of each submodule worktree", async () => {
      const { provider, mounts, readOnly } = recordingProvider();
      const sandbox = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: provider,
      });
      try {
        const workspace = mounts().find(
          (m) => m.hostPath === worktreeOf("w"),
        )?.sandboxPath;
        expect(workspace).toBeDefined();
        const record = path.join(gitDir, "worktrees", "sub");
        const covered = [
          ...controlFilesOf(`${workspace}/repos/sub`),
          path.join(record, "commondir"),
          path.join(record, "config.worktree"),
          path.join(record, "gitdir"),
        ];
        expect(covered.filter((file) => !readOnly().has(file))).toStrictEqual(
          [],
        );
        // What git writes in the submodule stays writable: no read-only mount covers its objects, or the record's own dir, where git writes HEAD and the index.
        const coveredByReadOnly = (dir: string) =>
          [...readOnly()].some((file) => isInside(dir, file));
        expect(coveredByReadOnly(path.join(gitDir, "objects"))).toBe(false);
        expect(coveredByReadOnly(record)).toBe(false);
        // And nothing outside the host repo is mounted (except the temp rewrites
        // of the worktree's own `gitdir` and its submodule worktree's `gitdir`).
        const gitdirMount = path.join(repo, ".git", "worktrees", "w", "gitdir");
        const subGitdirMountPath = path.join(record, "gitdir");
        const subGitdirMount = mounts().find(
          (m) => m.sandboxPath === subGitdirMountPath,
        );
        expect(subGitdirMount).toBeDefined();
        expect(readMountFile(subGitdirMount)).toBe(
          `${workspace}/repos/sub/.git\n`,
        );
        expect(
          mounts()
            .filter((m) => !isInside(m.hostPath, repo))
            .filter(
              (m) => !isAnyGitdirRewrite(m, [gitdirMount, subGitdirMountPath]),
            )
            .map((m) => m.hostPath),
        ).toStrictEqual([]);
      } finally {
        await sandbox.close();
      }
    });

    it("cover the git files of the submodules in the checkout under the head strategy", async () => {
      const { provider, mounts, readOnly } = recordingProvider();
      const sandbox = await createSandbox({
        branchStrategy: { type: "head" },
        cwd: repo,
        sandbox: provider,
      });
      try {
        const checkoutRoot = mounts().find(
          (m) => m.hostPath === repo,
        )?.sandboxPath;
        expect(checkoutRoot).toBeDefined();
        const checkout = `${checkoutRoot}/repos/sub`;
        expect(
          controlFilesOf(checkout).filter((file) => !readOnly().has(file)),
        ).toStrictEqual([]);
      } finally {
        await sandbox.close();
      }
    });

    it("make the mounts in another worktree's submodule worktrees optional, not its own", async () => {
      const first = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      const { provider, mounts } = recordingProvider();
      const second = await createSandbox({
        branch: "v",
        cwd: repo,
        sandbox: provider,
      });
      try {
        // The record of each worktree's submodule worktree: where its `.git` leads.
        const recordOf = (branch: string) =>
          readFileSync(path.join(checkoutIn(branch), ".git"), "utf8")
            .trim()
            .replace(/^gitdir: /u, "");
        const flagsIn = (dir: string) =>
          mounts().filter((m) => isInside(m.sandboxPath, dir));
        expect(flagsIn(recordOf("v"))).not.toHaveLength(0);
        expect(flagsIn(recordOf("v")).map((m) => m.optional)).not.toContain(
          true,
        );
        expect(flagsIn(recordOf("w"))).not.toHaveLength(0);
        expect(flagsIn(recordOf("w")).map((m) => m.optional)).not.toContain(
          false,
        );
      } finally {
        await second.close();
        await first.close();
      }
    });

    it("rewrites sibling submodule worktree gitdir mounts to unique stand-ins without colliding across submodules", async () => {
      const otherSource = path.join(root, "other-source");
      mkdirSync(otherSource);
      git(otherSource, "init", "-q", "-b", "main");
      writeFileSync(path.join(otherSource, "b.txt"), "b\n");
      git(otherSource, "add", ".");
      git(otherSource, "commit", "-q", "-m", "init other");
      // Same submodule directory basename (`sub`) at a second path (`other/sub`)
      // so both submodule worktree records share basename `sub`.
      git(
        repo,
        "-c",
        "protocol.file.allow=always",
        "submodule",
        "add",
        "-q",
        otherSource,
        "other/sub",
      );
      git(repo, "commit", "-q", "-m", "add second sub");
      const otherGitDir = path.join(repo, ".git", "modules", "other", "sub");

      const first = await createSandbox({
        branch: "w",
        cwd: repo,
        sandbox: recordingProvider().provider,
      });
      const secondHarness = recordingProvider();
      const second = await createSandbox({
        branch: "v",
        cwd: repo,
        sandbox: secondHarness.provider,
      });
      try {
        const mounts = secondHarness.mounts();
        const workspace = mounts.find(
          (m) => m.hostPath === worktreeOf("v"),
        )?.sandboxPath;
        expect(workspace).toBeDefined();

        const otherWorktreesMount = mounts.find(
          (m) => m.sandboxPath === "/.sandcastle-other-worktrees",
        );
        expect(otherWorktreesMount).toBeDefined();
        const standInRoot = hostPathOfMount(otherWorktreesMount);

        // Locate each worktree's exact submodule admin dir from its `.git` pointer.
        const adminDirOf = (branch: string, subPath: string) =>
          readFileSync(path.join(worktreeOf(branch), subPath, ".git"), "utf8")
            .trim()
            .replace(/^gitdir: /u, "");
        const wReposAdmin = adminDirOf("w", "repos/sub");
        const wOtherAdmin = adminDirOf("w", "other/sub");
        const vReposAdmin = adminDirOf("v", "repos/sub");
        const vOtherAdmin = adminDirOf("v", "other/sub");

        const mountFor = (adminDir: string) =>
          mounts.find((m) => m.sandboxPath === path.join(adminDir, "gitdir"));

        expect(readMountFile(mountFor(vReposAdmin))).toBe(
          `${workspace}/repos/sub/.git\n`,
        );
        expect(readMountFile(mountFor(vOtherAdmin))).toBe(
          `${workspace}/other/sub/.git\n`,
        );

        const wReposRewrite = readMountFile(mountFor(wReposAdmin)).trim();
        const wOtherRewrite = readMountFile(mountFor(wOtherAdmin)).trim();
        expect(wReposRewrite).toMatch(
          /^\/\.sandcastle-other-worktrees\/\.submodules\/.*\/\.git$/u,
        );
        expect(wOtherRewrite).toMatch(
          /^\/\.sandcastle-other-worktrees\/\.submodules\/.*\/\.git$/u,
        );
        expect(wReposRewrite).not.toBe(wOtherRewrite);

        const standInFile = (sandboxGitFile: string) =>
          path.join(
            standInRoot,
            path.posix.relative("/.sandcastle-other-worktrees", sandboxGitFile),
          );
        expect(readFileSync(standInFile(wReposRewrite), "utf8")).toBe(
          `gitdir: ${wReposAdmin}\n`,
        );
        expect(readFileSync(standInFile(wOtherRewrite), "utf8")).toBe(
          `gitdir: ${wOtherAdmin}\n`,
        );
        expect(existsSync(path.join(otherGitDir, "worktrees"))).toBe(true);

        // Under head strategy while worktree `w` exists, `w`'s submodule
        // `gitdir` mounts are also rewritten to stand-ins under `/.sandcastle-other-worktrees/`.
        const headHarness = recordingProvider();
        const headSandbox = await createSandbox({
          branchStrategy: { type: "head" },
          cwd: repo,
          sandbox: headHarness.provider,
        });
        try {
          const headMounts = headHarness.mounts();
          const headReposMount = headMounts.find(
            (m) => m.sandboxPath === path.join(wReposAdmin, "gitdir"),
          );
          expect(headReposMount).toBeDefined();
          expect(readMountFile(headReposMount).trim()).toMatch(
            /^\/\.sandcastle-other-worktrees\/\.submodules\/.*\/\.git$/u,
          );
        } finally {
          await headSandbox.close();
        }
      } finally {
        await second.close();
        await first.close();
      }
    });
  });
});
