/**
 * What git in a non-native bind-mount sandbox reads as each submodule
 * worktree's location.
 *
 * Each submodule worktree under `.git/modules/<name>/worktrees/<worktree>` has
 * a `gitdir` file naming its `.git` on the host. Just like the host repo's own
 * linked worktrees (`worktreeRecordsInSandbox.ts`), a sandbox from `docker()`
 * or `podman()` mounts only its own worktree at `SANDBOX_REPO_DIR` and no
 * other worktree, so git inside a submodule would otherwise see every
 * submodule worktree as deleted. This produces read-only `gitdir` copies
 * pointing to the sandbox path for the sandbox's own submodule worktrees, and
 * uniquely namespaced stand-in `.git` files under
 * `OTHER_WORKTREES_SANDBOX_DIR/.submodules` for all other submodule worktrees.
 */

import { isAbsolute, join, posix, relative } from "node:path";
import { Effect, Option } from "effect";
import { realPath } from "./gitMountFs.js";
import type { GitMount } from "./protectGitMounts.js";
import type { WorktreeRecord } from "./submoduleGitDirs.js";
import {
  isWithin,
  modulesUnder,
  worktreeRecordsOf,
} from "./submoduleGitDirs.js";

/** A file to write into the temp dir, as a `/`-separated path in it. */
export interface WorktreeRecordRewrite {
  readonly file: string;
  readonly contents: string;
}

/** Where a sandbox mounts its own workspace on the host and inside the sandbox. */
export interface SandboxWorkspace {
  readonly worktreeOrRepoPath: string;
  readonly sandboxRepoDir: string;
}

const toMountPath = (p: string): string =>
  process.platform === "win32" ? p.replaceAll("\\", "/") : p;

/**
 * The sandbox path of a submodule checkout inside `sandboxRepoDir`, when
 * `checkout` lies inside `realWorkspace`.
 */
const ownSubmoduleInSandbox = (
  checkout: Option.Option<string>,
  realWorkspace: Option.Option<string>,
  sandboxRepoDir: string,
): string | undefined => {
  if (Option.isNone(checkout) || Option.isNone(realWorkspace)) {
    return undefined;
  }
  if (!isWithin(checkout.value, realWorkspace.value)) {
    return undefined;
  }
  const rel = toMountPath(relative(realWorkspace.value, checkout.value));
  if (rel === "" || rel === ".sandcastle" || rel.startsWith(".sandcastle/")) {
    return undefined;
  }
  return posix.join(sandboxRepoDir, rel);
};

/**
 * The rewrites for one submodule worktree record whose `gitdir` the sandbox
 * sees read-only at `mountSandboxPath`.
 */
const rewritesForSubmoduleRecord = (params: {
  readonly relAdmin: string;
  readonly mountSandboxPath: string;
  readonly ownIn: string | undefined;
  readonly otherWorktreesSandboxDir: string;
}): {
  readonly gitdir: WorktreeRecordRewrite;
  readonly all: readonly WorktreeRecordRewrite[];
} => {
  const { relAdmin, mountSandboxPath, ownIn, otherWorktreesSandboxDir } =
    params;
  const gitdirFile = posix.join("submodule-gitdir", relAdmin, "gitdir");
  if (ownIn !== undefined) {
    const gitdir = {
      file: gitdirFile,
      contents: `${posix.join(ownIn, ".git")}\n`,
    };
    return { gitdir, all: [gitdir] };
  }
  const standInRel = posix.join(".submodules", relAdmin);
  const gitdir = {
    file: gitdirFile,
    contents: `${posix.join(otherWorktreesSandboxDir, standInRel, ".git")}\n`,
  };
  const standIn = {
    file: posix.join("worktrees", standInRel, ".git"),
    contents: `gitdir: ${posix.dirname(mountSandboxPath)}\n`,
  };
  return { gitdir, all: [gitdir, standIn] };
};

interface RecordContext {
  readonly commonDir: string;
  readonly mounts: readonly GitMount[];
  readonly workspace: SandboxWorkspace;
  readonly realWorkspace: Option.Option<string>;
  readonly otherWorktreesSandboxDir: string;
}

const rewriteForRecord = (record: WorktreeRecord, ctx: RecordContext) =>
  Effect.gen(function* () {
    const gitdirPath = yield* realPath(join(record.adminDir, "gitdir"));
    if (Option.isNone(gitdirPath)) {
      return undefined;
    }
    const gitdirFile = toMountPath(gitdirPath.value);
    const mount = ctx.mounts.find(
      (m) => m.readonly === true && m.hostPath === gitdirFile,
    );
    if (mount === undefined) {
      return undefined;
    }
    const relAdmin = toMountPath(relative(ctx.commonDir, record.adminDir));
    if (relAdmin === "" || relAdmin.startsWith("..") || isAbsolute(relAdmin)) {
      return undefined;
    }
    const ownIn = ownSubmoduleInSandbox(
      record.checkout,
      ctx.realWorkspace,
      ctx.workspace.sandboxRepoDir,
    );
    return {
      gitdirFile,
      ...rewritesForSubmoduleRecord({
        relAdmin,
        mountSandboxPath: mount.sandboxPath,
        ownIn,
        otherWorktreesSandboxDir: ctx.otherWorktreesSandboxDir,
      }),
    };
  });

/**
 * The rewrites for each submodule worktree record under `commonDir` whose
 * `gitdir` a read-only mount in `mounts` shows, and which rewrite each such
 * mount's host path shows instead.
 */
export const submoduleRewritesOf = (params: {
  readonly commonDir: string;
  readonly mounts: readonly GitMount[];
  readonly workspace: SandboxWorkspace;
  readonly otherWorktreesSandboxDir: string;
}): Effect.Effect<{
  readonly shownInstead: Map<string, WorktreeRecordRewrite>;
  readonly rewrites: WorktreeRecordRewrite[];
}> =>
  Effect.gen(function* () {
    const { commonDir, mounts, workspace, otherWorktreesSandboxDir } = params;
    const shownInstead = new Map<string, WorktreeRecordRewrite>();
    const rewrites: WorktreeRecordRewrite[] = [];
    if (process.platform === "win32") {
      return { shownInstead, rewrites };
    }
    const realWorkspace = yield* realPath(workspace.worktreeOrRepoPath);
    const ctx: RecordContext = {
      commonDir,
      mounts,
      workspace,
      realWorkspace,
      otherWorktreesSandboxDir,
    };
    for (const gitDir of yield* modulesUnder(commonDir)) {
      for (const record of yield* worktreeRecordsOf(gitDir)) {
        const result = yield* rewriteForRecord(record, ctx);
        if (result !== undefined) {
          shownInstead.set(result.gitdirFile, result.gitdir);
          rewrites.push(...result.all);
        }
      }
    }
    return { shownInstead, rewrites };
  });
