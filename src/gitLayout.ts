/**
 * Where a working directory's `.git` leads: the one reader of git's layouts.
 *
 * Git gives a checkout one of three. A `.git` directory is a repository, and
 * is its own common dir. A `.git` file whose `gitdir:` leads to
 * `<common dir>/worktrees/<name>`, with a `commondir` file leading back, is a
 * linked worktree. And a `.git` file whose `gitdir:` leads to
 * `<superproject>/.git/modules/<path>`, with no `commondir` of its own, is an
 * absorbed submodule: a repository in its own right whose history git keeps
 * inside its superproject's, under the submodule's path in it. Its git dir is
 * its own common dir too.
 *
 * Every place that runs git on the host or mounts git into a sandbox reads
 * the layout from here (`hostGitDir.ts`, `SandboxFactory.ts`,
 * `protectGitMounts.ts`, `gitMountsAtStart.ts`), so that all of them know the
 * same three, and none parses a pointer itself. A reader that has to refuse
 * an unexpected layout gets its reason from {@link LayoutReading}; the others
 * skip what they cannot read, as git on the host could not either.
 */

import { basename, dirname, join, resolve } from "node:path";
import { Effect, Option } from "effect";
import { realPath, readText, statOf } from "./gitMountFs.js";

const GITDIR_LINE = /^gitdir: (?<path>.+)$/u;

/** A layout's git dir and common dir. */
interface GitDirs {
  /** The git dir, as a real path. */
  readonly gitDir: string;
  /** The common dir, as a real path. */
  readonly commonDir: string;
  /**
   * The git dir and the common dir as the pointer names them, resolved
   * against the checkout with symlinks not followed. `undefined` without a
   * pointer.
   */
  readonly gitDirAsWritten: string | undefined;
  readonly commonDirAsWritten: string | undefined;
}

/** A `.git` directory: a repository that is its own common dir. */
export interface DirectoryLayout extends GitDirs {
  readonly kind: "directory";
  readonly commonDir: string;
  readonly pointerFile: undefined;
  readonly gitDirAsWritten: undefined;
  readonly commonDirAsWritten: undefined;
}

/** A `.git` file to `<common dir>/worktrees/<name>`: a linked worktree. */
export interface LinkedWorktreeLayout extends GitDirs {
  readonly kind: "linked-worktree";
  /** The pointer file, as a real path. */
  readonly pointerFile: string;
  readonly gitDirAsWritten: string;
  readonly commonDirAsWritten: string;
}

/**
 * A `.git` file to `<superproject>/.git/modules/<path>`: an absorbed
 * submodule, a repository whose git dir is its own common dir.
 */
export interface AbsorbedSubmoduleLayout extends GitDirs {
  readonly kind: "absorbed-submodule";
  readonly commonDir: string;
  readonly pointerFile: string;
  readonly gitDirAsWritten: string;
  readonly commonDirAsWritten: string;
}

/** How a checkout's git dir relates to its common dir. */
export type GitLayoutKind = GitLayout["kind"];

export type GitLayout =
  | DirectoryLayout
  | LinkedWorktreeLayout
  | AbsorbedSubmoduleLayout;

/** Why a `.git` pointer file does not lead to one of git's layouts. */
export type LayoutProblem =
  | { readonly problem: "not-a-pointer"; readonly file: string }
  | { readonly problem: "unreadable"; readonly path: string }
  | { readonly problem: "unresolvable"; readonly path: string }
  | {
      readonly problem: "not-a-worktree";
      readonly file: string;
      readonly gitDir: string;
      readonly commonDir: string;
    }
  | {
      readonly problem: "not-a-submodule";
      readonly file: string;
      readonly gitDir: string;
    };

type Invalid = { readonly kind: "invalid" } & LayoutProblem;

/** What `<dir>/.git` is. */
export type LayoutReading =
  | { readonly kind: "missing" }
  | { readonly kind: "other" }
  | GitLayout
  | Invalid;

/**
 * Follows `<dir>/.git`. Never fails: a `.git` that isn't there is `missing`,
 * one that is neither a directory nor a regular file is `other`, and a
 * pointer that leads anywhere but git's layouts is `invalid`, with the reason.
 */
export const readGitLayout = (dir: string): Effect.Effect<LayoutReading> =>
  Effect.gen(function* () {
    const dotGit = join(dir, ".git");
    const stat = yield* statOf(dotGit);
    if (Option.isNone(stat)) {
      return { kind: "missing" };
    }
    if (stat.value.isDirectory()) {
      const gitDir = yield* realPath(dotGit);
      return Option.isSome(gitDir)
        ? {
            kind: "directory",
            gitDir: gitDir.value,
            commonDir: gitDir.value,
            pointerFile: undefined,
            gitDirAsWritten: undefined,
            commonDirAsWritten: undefined,
          }
        : { kind: "invalid", problem: "unresolvable", path: dotGit };
    }
    if (!stat.value.isFile()) {
      return { kind: "other" };
    }
    return yield* readPointer(dir, dotGit);
  });

/** What a pointer file names, once its `gitdir:` line resolves. */
interface Pointer {
  /** The pointer file, as a real path. */
  readonly file: string;
  /** The `gitdir:` target, resolved against the checkout, symlinks not followed. */
  readonly gitDirAsWritten: string;
  /** That target, as a real path. */
  readonly gitDir: string;
}

const readPointerFile = (
  dir: string,
  dotGit: string,
): Effect.Effect<Pointer | Invalid> =>
  Effect.gen(function* () {
    const text = yield* readText(dotGit);
    if (Option.isNone(text)) {
      return { kind: "invalid", problem: "unreadable", path: dotGit };
    }
    const target = GITDIR_LINE.exec(text.value.trim())?.groups?.["path"];
    if (target === undefined) {
      return { kind: "invalid", problem: "not-a-pointer", file: dotGit };
    }
    const gitDirAsWritten = resolve(dir, target);
    const gitDir = yield* realPath(gitDirAsWritten);
    const file = yield* realPath(dotGit);
    return Option.isSome(gitDir) && Option.isSome(file)
      ? { file: file.value, gitDirAsWritten, gitDir: gitDir.value }
      : { kind: "invalid", problem: "unresolvable", path: gitDirAsWritten };
  });

/** A git dir's `commondir` file: absent, its text, or there and unreadable. */
type Commondir =
  | { readonly kind: "absent" }
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "unreadable"; readonly path: string };

const commondirOf = (gitDir: string): Effect.Effect<Commondir> =>
  Effect.gen(function* () {
    const file = join(gitDir, "commondir");
    if (Option.isNone(yield* statOf(file))) {
      return { kind: "absent" };
    }
    const text = yield* readText(file);
    return Option.isSome(text)
      ? { kind: "text", text: text.value }
      : { kind: "unreadable", path: file };
  });

/**
 * True for a git dir under the `modules` dir of a `.git` dir. Git keeps an
 * absorbed submodule's git dir at `<superproject>/.git/modules/<path>`, where
 * `<path>` is the submodule's path in the superproject, slashes included:
 * `.git/modules/repositories/sandcastle` for a submodule at
 * `repositories/sandcastle`.
 */
const isModuleGitDir = (gitDir: string): boolean => {
  const parts = gitDir.split(/[\\/]/u);
  const dotGit = parts.lastIndexOf(".git");
  return (
    dotGit !== -1 &&
    parts[dotGit + 1] === "modules" &&
    parts.length > dotGit + 2
  );
};

/**
 * Where a pointer whose git dir is its own common dir leads. An absorbed
 * submodule's git dir lies under `.git/modules` (see `isModuleGitDir`), and
 * holds a `HEAD`.
 */
const ownCommonDir = (
  pointer: Pointer,
  dotGit: string,
): Effect.Effect<LayoutReading> =>
  Effect.gen(function* () {
    const { file, gitDir, gitDirAsWritten } = pointer;
    const head = yield* statOf(join(gitDir, "HEAD"));
    return isModuleGitDir(gitDir) && Option.isSome(head) && head.value.isFile()
      ? {
          kind: "absorbed-submodule",
          gitDir,
          commonDir: gitDir,
          pointerFile: file,
          gitDirAsWritten,
          commonDirAsWritten: gitDirAsWritten,
        }
      : {
          kind: "invalid",
          problem: "not-a-submodule",
          file: dotGit,
          gitDir,
        };
  });

/**
 * Where a pointer whose git dir names another dir in `commondir` leads. A
 * linked worktree's admin dir sits under that common dir as
 * `worktrees/<name>`. A `commondir` that names the git dir itself (`./`) is
 * no worktree: the git dir is its own common dir.
 */
const withCommondir = (
  pointer: Pointer,
  dotGit: string,
  commondir: string,
): Effect.Effect<LayoutReading> =>
  Effect.gen(function* () {
    const { file, gitDir, gitDirAsWritten } = pointer;
    const named = resolve(gitDir, commondir.trim());
    const commonDir = yield* realPath(named);
    if (Option.isNone(commonDir)) {
      return { kind: "invalid", problem: "unresolvable", path: named };
    }
    if (commonDir.value === gitDir) {
      return yield* ownCommonDir(pointer, dotGit);
    }
    const layoutParent = yield* realPath(dirname(dirname(gitDir)));
    return basename(dirname(gitDir)) === "worktrees" &&
      Option.isSome(layoutParent) &&
      layoutParent.value === commonDir.value
      ? {
          kind: "linked-worktree",
          gitDir,
          commonDir: commonDir.value,
          pointerFile: file,
          gitDirAsWritten,
          commonDirAsWritten: resolve(gitDirAsWritten, "..", ".."),
        }
      : {
          kind: "invalid",
          problem: "not-a-worktree",
          file: dotGit,
          gitDir,
          commonDir: commonDir.value,
        };
  });

/** Classifies the checkout `dir` from its pointer file `dotGit`. */
const readPointer = (
  dir: string,
  dotGit: string,
): Effect.Effect<LayoutReading> =>
  Effect.gen(function* () {
    const pointer = yield* readPointerFile(dir, dotGit);
    if ("kind" in pointer) {
      return pointer;
    }
    const commondir = yield* commondirOf(pointer.gitDir);
    if (commondir.kind === "unreadable") {
      return { kind: "invalid", problem: "unreadable", path: commondir.path };
    }
    return commondir.kind === "text"
      ? yield* withCommondir(pointer, dotGit, commondir.text)
      : yield* ownCommonDir(pointer, dotGit);
  });
