/**
 * The submodules a checkout contains, and where each keeps its git.
 *
 * A tree records a submodule as a gitlink (mode `160000`): a path, and the
 * commit pinned there. Git keeps the submodule's git dir, the module git
 * dir, under the containing repository's own, at `modules/<name>`, however
 * the submodule's checkout is laid out (`gitLayout.ts`), and nests a
 * submodule's own submodules the same way under it.
 *
 * A bind-mount sandbox can write to the worktree and to the git dir that
 * holds `modules/`, so nothing here takes a directory's name, or a pointer,
 * for what it is: a layout comes from `gitLayout.ts`, a module git dir is a
 * directory that holds a `HEAD`, and a symlink is never followed. Every git
 * command runs through `hostGit()`.
 */

import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { Effect, Option } from "effect";
import { WorktreeError } from "./errors.js";
import { listDir, readText, realPath, statOf } from "./gitMountFs.js";
import type { GitLayout, LayoutReading } from "./gitLayout.js";
import { readGitLayout } from "./gitLayout.js";
import { hostGit } from "./hostGit.js";

/** A submodule as a tree records it: its path, and the commit pinned there. */
export interface Gitlink {
  readonly path: string;
  readonly commit: string;
}

/** A submodule as the `.gitmodules` of a checkout names it. */
export interface SubmoduleEntry {
  readonly name: string;
  readonly path: string;
}

/** A linked worktree's record under a git dir's `worktrees/`. */
export interface WorktreeRecord {
  /** The record: `<git dir>/worktrees/<name>`. */
  readonly adminDir: string;
  /** The checkout the record names, when that still exists. */
  readonly checkout: Option.Option<string>;
}

/** A submodule's checkout inside a worktree: a linked worktree of the submodule's git dir. */
export interface SubmoduleWorktree {
  /** The submodule's git dir, whose objects and refs the checkout shares. */
  readonly gitDir: string;
  /** The checkout's record under that git dir. */
  readonly adminDir: string;
  /** The checkout. */
  readonly checkout: string;
}

/** Git in the checkout `cwd` on the host, failing with `WorktreeError`. */
export const git = (
  args: readonly string[],
  cwd: string,
): Effect.Effect<string, WorktreeError> =>
  hostGit(args, cwd).pipe(
    Effect.mapError((e) => new WorktreeError({ message: e.message })),
  );

/** Whether `child` is `parent` or lies inside it. */
export const isWithin = (child: string, parent: string): boolean => {
  const rel = relative(parent, child);
  return (
    rel === "" || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith("../"))
  );
};

const isLayout = (reading: LayoutReading): reading is GitLayout =>
  reading.kind === "directory" ||
  reading.kind === "linked-worktree" ||
  reading.kind === "absorbed-submodule";

/**
 * The real common dir of the checkout at `dir`: `None` when its `.git` is
 * not one of git's layouts (`gitLayout.ts`).
 */
export const commonDirOf = (
  dir: string,
): Effect.Effect<Option.Option<string>> =>
  Effect.map(readGitLayout(dir), (reading) =>
    isLayout(reading) ? Option.some(reading.commonDir) : Option.none<string>(),
  );

const GITLINK_MODE = "160000";

/** The gitlink in one `-z` record of `git ls-tree`, when the record is one. */
const gitlinkOf = (record: string): Gitlink[] => {
  const tab = record.indexOf("\t");
  const [mode, , commit] = record.slice(0, tab).split(" ");
  return tab > 0 && mode === GITLINK_MODE && commit !== undefined
    ? [{ path: record.slice(tab + 1), commit }]
    : [];
};

/**
 * The gitlinks of the tree `HEAD` names in the checkout `dir`: every
 * submodule it contains, each with the commit pinned there.
 */
export const gitlinksOf = (
  dir: string,
): Effect.Effect<Gitlink[], WorktreeError> =>
  git(["ls-tree", "-r", "-z", "--full-tree", "HEAD"], dir).pipe(
    Effect.map((out) => out.split("\0").flatMap((record) => gitlinkOf(record))),
  );

const SUBMODULE_PATH = /^submodule\..*\.path$/u;

/** One `-z --get-regexp` record of `git config`: `submodule.<name>.path\n<path>`. */
const entryOf = (record: string): SubmoduleEntry[] => {
  const nl = record.indexOf("\n");
  const key = record.slice(0, nl);
  return nl > 0 && SUBMODULE_PATH.test(key)
    ? [
        {
          name: key.slice("submodule.".length, -".path".length),
          path: record.slice(nl + 1),
        },
      ]
    : [];
};

/**
 * The submodules the `.gitmodules` of `dir` names: none when there is no
 * such file, or when git can't read it.
 */
export const submoduleEntriesOf = (
  dir: string,
): Effect.Effect<SubmoduleEntry[]> =>
  git(
    [
      "config",
      "--file",
      join(dir, ".gitmodules"),
      "-z",
      "--get-regexp",
      SUBMODULE_PATH.source,
    ],
    dir,
  ).pipe(
    Effect.map((out) => out.split("\0").flatMap((record) => entryOf(record))),
    Effect.catchAll(() => Effect.succeed([])),
  );

/**
 * The git dir of the submodule at `path` in the checkout `dir`, when `dir`
 * has the submodule checked out and git keeps its git dir under `dir`'s own
 * (`modules/`), as `git submodule add` puts it. `None` for a submodule `dir`
 * doesn't have checked out, one that is a repository of its own (its `.git`
 * a directory), and one whose pointer leads somewhere else.
 */
export const submoduleGitDirOf = (
  dir: string,
  path: string,
): Effect.Effect<Option.Option<string>> =>
  Effect.gen(function* () {
    const own = yield* commonDirOf(dir);
    const reading = yield* readGitLayout(join(dir, path));
    return Option.isSome(own) &&
      isLayout(reading) &&
      isWithin(reading.commonDir, join(own.value, "modules"))
      ? Option.some(reading.commonDir)
      : Option.none<string>();
  });

/**
 * The module git dirs under the `modules` dir of a git dir. Git files a
 * submodule's by its path (`modules/<path…>/<name>`), so a directory there
 * is a module git dir when it holds a `HEAD`; the others are the path, and
 * are descended. A module git dir's own `modules/` holds its submodule's,
 * the same way. A symlink is never followed.
 */
const moduleGitDirsUnder = (modules: string): Effect.Effect<string[]> =>
  Effect.gen(function* () {
    const found: string[] = [];
    const names = Option.getOrElse(yield* listDir(modules), () => []);
    for (const name of names) {
      const dir = join(modules, name);
      const info = yield* statOf(dir);
      const head = yield* statOf(join(dir, "HEAD"));
      if (Option.isNone(info) || !info.value.isDirectory()) {
        continue;
      }
      found.push(
        ...(Option.isSome(head) && head.value.isFile()
          ? [dir, ...(yield* moduleGitDirsUnder(join(dir, "modules")))]
          : yield* moduleGitDirsUnder(dir)),
      );
    }
    return found;
  });

/** The module git dirs under `gitDir`: one for each submodule git keeps there, at any depth. */
export const modulesUnder = (gitDir: string): Effect.Effect<string[]> =>
  moduleGitDirsUnder(join(gitDir, "modules"));

/**
 * The records under `gitDir/worktrees/`, each a directory that is no
 * symlink, with the checkout it names when that still exists.
 */
export const worktreeRecordsOf = (
  gitDir: string,
): Effect.Effect<WorktreeRecord[]> =>
  Effect.gen(function* () {
    const adminRoot = join(gitDir, "worktrees");
    const records: WorktreeRecord[] = [];
    const names = Option.getOrElse(yield* listDir(adminRoot), () => []);
    for (const name of names) {
      const adminDir = join(adminRoot, name);
      const info = yield* statOf(adminDir);
      if (Option.isNone(info) || !info.value.isDirectory()) {
        continue;
      }
      const gitdir = yield* readText(join(adminDir, "gitdir"));
      const named =
        Option.isSome(gitdir) && gitdir.value.trim() !== ""
          ? resolve(adminDir, gitdir.value.trim())
          : undefined;
      const real =
        named === undefined ? Option.none<string>() : yield* realPath(named);
      records.push({
        adminDir,
        checkout: Option.isSome(real)
          ? Option.some(dirname(real.value))
          : Option.none<string>(),
      });
    }
    return records;
  });

/**
 * The submodule worktrees inside the checkout `dir`: the linked worktrees of
 * the module git dirs under `dir`'s git dir whose checkout lies inside `dir`.
 */
export const submoduleWorktreesIn = (
  dir: string,
): Effect.Effect<SubmoduleWorktree[]> =>
  Effect.gen(function* () {
    const commonDir = yield* commonDirOf(dir);
    const real = yield* realPath(dir);
    if (Option.isNone(commonDir) || Option.isNone(real)) {
      return [];
    }
    const found: SubmoduleWorktree[] = [];
    for (const gitDir of yield* modulesUnder(commonDir.value)) {
      for (const record of yield* worktreeRecordsOf(gitDir)) {
        if (
          Option.isSome(record.checkout) &&
          isWithin(record.checkout.value, real.value)
        ) {
          found.push({
            gitDir,
            adminDir: record.adminDir,
            checkout: record.checkout.value,
          });
        }
      }
    }
    return found;
  });

/**
 * Every submodule checkout inside the checkout `dir` whose git dir is a
 * module git dir under `dir`'s: the submodule worktrees in it, and the
 * submodules `.gitmodules` names that are checked out in `dir` otherwise,
 * as the head strategy sees them. None on Windows, where the git mounts
 * keep their own assumptions (ADR 0026).
 */
export const submoduleCheckoutsIn = (dir: string): Effect.Effect<string[]> =>
  Effect.gen(function* () {
    if (process.platform === "win32") {
      return [];
    }
    const worktrees = (yield* submoduleWorktreesIn(dir)).map(
      (submoduleWorktree) => submoduleWorktree.checkout,
    );
    const checkedOut: string[] = [];
    for (const entry of yield* submoduleEntriesOf(dir)) {
      const checkout = resolve(dir, entry.path);
      if (
        isWithin(checkout, resolve(dir)) &&
        Option.isSome(yield* submoduleGitDirOf(dir, entry.path))
      ) {
        checkedOut.push(checkout);
      }
    }
    return [...new Set([...worktrees, ...checkedOut])];
  });
