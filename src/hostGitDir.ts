/**
 * Checks where a working directory's `.git` leads before git runs on the host
 * there. See `hostGit.ts`. The layouts are read by `gitLayout.ts`; this file
 * decides what each one means for host git.
 */

import { basename, dirname, join, resolve } from "node:path";
import { Effect } from "effect";
import { HostGitError } from "./errors.js";
import type { LayoutProblem } from "./gitLayout.js";
import { readGitLayout } from "./gitLayout.js";

const refusal = (args: readonly string[], message: string): HostGitError =>
  new HostGitError({
    message: `Refusing to run git on the host: ${message}`,
    args,
    stdout: "",
    stderr: "",
  });

/** A worktree Sandcastle created: `<repo>/.sandcastle/worktrees/<name>`. */
const isManagedWorktree = (dir: string): boolean => {
  const parent = dirname(resolve(dir));
  return (
    basename(parent) === "worktrees" &&
    basename(dirname(parent)) === ".sandcastle"
  );
};

/** What a pointer that leads somewhere git's layouts don't is refused with. */
const problemMessage = (p: LayoutProblem): string => {
  switch (p.problem) {
    case "not-a-pointer": {
      return `${p.file} is not a gitdir pointer`;
    }
    case "unreadable": {
      return `cannot read ${p.path}`;
    }
    case "unresolvable": {
      return `cannot resolve ${p.path}`;
    }
    case "not-a-worktree": {
      return `${p.file} points at ${p.gitDir}, which is not a worktree of ${p.commonDir}`;
    }
    case "not-a-submodule": {
      return `${p.file} points at ${p.gitDir}, which is neither a linked worktree's admin dir nor a submodule's git dir`;
    }
  }
};

const invalidRefusal = (
  args: readonly string[],
  problem: LayoutProblem,
): HostGitError => refusal(args, problemMessage(problem));

/** The git common dir of the repository whose top level is `repoDir`. */
const commonDirOf = (
  args: readonly string[],
  repoDir: string,
): Effect.Effect<string, HostGitError> =>
  Effect.gen(function* () {
    const reading = yield* readGitLayout(repoDir);
    if (reading.kind === "invalid") {
      return yield* invalidRefusal(args, reading);
    }
    return reading.kind === "missing" || reading.kind === "other"
      ? yield* refusal(args, `cannot stat ${join(repoDir, ".git")}`)
      : reading.commonDir;
  });

/** Environment pinning git to a repository's git dirs. */
export type GitDirPins = Readonly<Record<string, string>>;

/**
 * Validates `cwd`'s `.git` before host git runs there, and returns the
 * environment that pins git to it. A normal repo, and an absorbed submodule,
 * need no pins. A linked worktree must have git's layout (see
 * `gitLayout.ts`), a worktree under `.sandcastle/worktrees/` must also belong
 * to the repo it sits in, and a linked worktree and an absorbed submodule are
 * both pinned with `GIT_DIR`, `GIT_COMMON_DIR` and `GIT_WORK_TREE` so git
 * never re-reads the pointer files.
 */
export const resolveGitDirPins = (
  cwd: string,
  args: readonly string[],
): Effect.Effect<GitDirPins, HostGitError> =>
  Effect.gen(function* () {
    const dotGit = join(cwd, ".git");
    const managed = isManagedWorktree(cwd);
    const reading = yield* readGitLayout(cwd);
    if (reading.kind === "invalid") {
      return yield* invalidRefusal(args, reading);
    }
    if (reading.kind === "other") {
      return yield* refusal(args, `${dotGit} is not a regular file`);
    }
    // A worktree Sandcastle created is always a linked worktree of the repo
    // it sits in: anything else there was put by something else.
    const notAWorktree = refusal(
      args,
      `${dotGit} is not a worktree's .git file`,
    );
    const none: GitDirPins = {};
    if (reading.kind === "missing" || reading.kind === "directory") {
      return managed ? yield* notAWorktree : none;
    }
    if (reading.kind === "absorbed-submodule") {
      const submodule: GitDirPins = {
        GIT_DIR: reading.gitDir,
        GIT_COMMON_DIR: reading.gitDir,
        GIT_WORK_TREE: cwd,
      };
      return managed ? yield* notAWorktree : submodule;
    }
    if (managed) {
      const repoDir = dirname(dirname(dirname(resolve(cwd))));
      const expected = yield* commonDirOf(args, repoDir);
      if (reading.commonDir !== expected) {
        return yield* refusal(
          args,
          `${dotGit} leads to ${reading.commonDir}, not to ${expected}`,
        );
      }
    }
    return {
      GIT_DIR: reading.gitDir,
      GIT_COMMON_DIR: reading.commonDir,
      GIT_WORK_TREE: cwd,
    };
  });
