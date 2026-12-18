/**
 * The config Sandcastle writes for a submodule it checked out into a
 * worktree (ADR 0029).
 *
 * `git submodule update` in a worktree checks the submodule out through its
 * shared git dir and rewrites that git dir's `core.worktree` to the
 * worktree's path, which breaks the host repo's own checkout of the
 * submodule. The worktree can't carry the mark in `.gitmodules`, which is
 * tracked, so it goes in the worktree's own `config.worktree`, which git
 * reads once `extensions.worktreeConfig` is set, and which Sandcastle
 * creates empty and mounts read-only. A `core.worktree` that was rewritten
 * anyway is pointed back at the checkout it belongs to.
 */

import { basename, dirname, join, relative, resolve } from "node:path";
import { Console, Effect, Option } from "effect";
import type { WorktreeError } from "./errors.js";
import { realPath } from "./gitMountFs.js";
import { readGitLayout } from "./gitLayout.js";
import {
  commonDirOf,
  git,
  submoduleEntriesOf,
  submoduleGitDirOf,
} from "./submoduleGitDirs.js";

/** A submodule of the host repo, by its path in it. */
export interface HostSubmodule {
  readonly hostRepoDir: string;
  readonly path: string;
}

/**
 * Tells `git submodule update` in the worktree at `worktreePath` to skip the
 * submodule at `path`, enabling `extensions.worktreeConfig` in the host
 * repo's config when it is unset. A submodule `.gitmodules` doesn't name is
 * left alone: `git submodule update` has nothing to update without a name.
 */
export const skipSubmoduleUpdate = (
  worktreePath: string,
  path: string,
): Effect.Effect<void, WorktreeError> =>
  Effect.gen(function* () {
    const entry = (yield* submoduleEntriesOf(worktreePath)).find(
      (e) => e.path === path,
    );
    if (entry === undefined) {
      return;
    }
    const enabled = yield* git(
      ["config", "--get", "extensions.worktreeConfig"],
      worktreePath,
    ).pipe(Effect.orElseSucceed(() => ""));
    if (enabled.trim() !== "true") {
      yield* git(["config", "extensions.worktreeConfig", "true"], worktreePath);
    }
    yield* git(
      ["config", "--worktree", `submodule.${entry.name}.update`, "none"],
      worktreePath,
    );
  });

/**
 * The main checkout of the submodule: the host repo's own when the host repo
 * is a main checkout, else the one in the main checkout of the repository
 * the host repo is a linked worktree of, when there is one and it leads to
 * the submodule's git dir.
 */
const mainCheckoutOf = (
  submodule: HostSubmodule,
): Effect.Effect<Option.Option<string>> =>
  Effect.gen(function* () {
    const own = join(submodule.hostRepoDir, submodule.path);
    const host = yield* readGitLayout(submodule.hostRepoDir);
    if (host.kind === "directory" || host.kind === "absorbed-submodule") {
      return yield* realPath(own);
    }
    const commonDir = yield* commonDirOf(submodule.hostRepoDir);
    if (Option.isNone(commonDir) || basename(commonDir.value) !== ".git") {
      return Option.none<string>();
    }
    const mainRepo = dirname(commonDir.value);
    return Option.isSome(yield* submoduleGitDirOf(mainRepo, submodule.path))
      ? yield* realPath(join(mainRepo, submodule.path))
      : Option.none<string>();
  });

/**
 * Points the submodule's `core.worktree` back at its main checkout when the
 * submodule has one and the key names something else. `git submodule update`
 * in a worktree rewrites it, and git then refuses every command in the main
 * checkout. Sandcastle's own git never reads it (`hostGit()` pins the git
 * dir and the work tree); the host's does.
 */
export const repairCoreWorktree = (
  submodule: HostSubmodule,
): Effect.Effect<void, WorktreeError> =>
  Effect.gen(function* () {
    const gitDir = yield* submoduleGitDirOf(
      submodule.hostRepoDir,
      submodule.path,
    );
    if (Option.isNone(gitDir)) {
      return;
    }
    const cwd = join(submodule.hostRepoDir, submodule.path);
    const current = yield* git(["config", "--get", "core.worktree"], cwd).pipe(
      Effect.orElseSucceed(() => ""),
    );
    const named = current.trim();
    if (named === "") {
      return;
    }
    const main = yield* mainCheckoutOf(submodule);
    const pointsTo = yield* realPath(resolve(gitDir.value, named));
    if (Option.isNone(main) || Option.contains(pointsTo, main.value)) {
      return;
    }
    yield* git(
      ["config", "core.worktree", relative(gitDir.value, main.value)],
      cwd,
    );
    yield* Console.log(
      `Pointed the git dir of submodule '${submodule.path}' back at its checkout in the host repo (its core.worktree named ${named})`,
    );
  });
