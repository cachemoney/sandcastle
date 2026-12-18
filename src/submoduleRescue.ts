/**
 * Keeps the commits a submodule worktree made once it is gone.
 *
 * A submodule worktree has a detached HEAD, and that HEAD is the only ref
 * naming its commits: the tree of the worktree around it records one commit
 * by hash, which is no ref. So before Sandcastle forgets a submodule
 * worktree, with the worktree around it or by pruning a record a killed run
 * left, the commits that no branch or remote-tracking ref of the submodule
 * protects go on a branch of the submodule's own.
 */

import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { Effect, Option } from "effect";
import type { WorktreeError } from "./errors.js";
import { readText } from "./gitMountFs.js";
import { git } from "./submoduleGitDirs.js";

const PREFIX = "sandcastle/submodule";

/** `name` as a ref can hold it: one dash for each character it can't. */
const dashed = (name: string): string =>
  name.replaceAll(/[^A-Za-z0-9._-]/gu, "-");

/** What is rescued: a commit of the submodule whose checkout is `cwd`, under `sandcastle/submodule/<path>/<worktree>`. */
export interface Rescue {
  /** A checkout of the submodule, where git runs. */
  readonly cwd: string;
  readonly commit: string;
  readonly path: string;
  readonly worktree: string;
}

/** How many commits `commit` has that no branch or remote-tracking ref of the submodule at `cwd` protects. */
const unheldCommitsIn = (
  commit: string,
  cwd: string,
): Effect.Effect<number, WorktreeError> =>
  git(
    ["rev-list", "--count", commit, "--not", "--branches", "--remotes"],
    cwd,
  ).pipe(Effect.map((count) => Number(count.trim())));

/** The branch `name` names, when it names `commit`; `None` when it names another or nothing. */
const holdingAlready = (
  name: string,
  rescue: Rescue,
): Effect.Effect<Option.Option<string>, WorktreeError> =>
  git(["rev-parse", `refs/heads/${name}`], rescue.cwd).pipe(
    Effect.map((at) =>
      at.trim() === rescue.commit ? Option.some(name) : Option.none<string>(),
    ),
    Effect.catchAll(() => Effect.succeed(Option.none<string>())),
  );

/**
 * Puts `rescue.commit` on a branch of the submodule when no branch or
 * remote-tracking ref of it protects it, succeeding with that branch. With
 * `None` when there was nothing to keep. The branch is
 * `sandcastle/submodule/<path>/<worktree>`; when a branch of that name holds
 * other commits, the commit goes on one under it with a random tail.
 */
export const rescueCommits = (
  rescue: Rescue,
): Effect.Effect<Option.Option<string>, WorktreeError> =>
  Effect.gen(function* () {
    if ((yield* unheldCommitsIn(rescue.commit, rescue.cwd)) === 0) {
      return Option.none<string>();
    }
    const name = `${PREFIX}/${dashed(rescue.path)}/${dashed(rescue.worktree)}`;
    const made = yield* Effect.either(
      git(["branch", name, rescue.commit], rescue.cwd),
    );
    if (made._tag === "Right") {
      return Option.some(name);
    }
    if (!made.left.message.includes("already exists")) {
      return yield* made.left;
    }
    const holding = yield* holdingAlready(name, rescue);
    if (Option.isSome(holding)) {
      return holding;
    }
    const fresh = `${name}/${randomBytes(4).toString("hex")}`;
    yield* git(["branch", fresh, rescue.commit], rescue.cwd);
    return Option.some(fresh);
  });

/** A detached HEAD, as a record holds it: the commit, when the record is a worktree's on one. */
const detachedHeadIn = (record: string): Effect.Effect<Option.Option<string>> =>
  Effect.map(readText(join(record, "HEAD")), (text) => {
    const head = Option.getOrElse(text, () => "").trim();
    return /^[0-9a-f]{40}$/u.test(head)
      ? Option.some(head)
      : Option.none<string>();
  });

/**
 * {@link rescueCommits} for a record whose checkout is gone: for the commits
 * its detached HEAD holds. An attached HEAD is a branch's, which needs no
 * other.
 */
export const rescueRecord = (
  record: string,
  rescue: Omit<Rescue, "commit">,
): Effect.Effect<Option.Option<string>, WorktreeError> =>
  Effect.gen(function* () {
    const head = yield* detachedHeadIn(record);
    if (Option.isNone(head)) {
      return Option.none<string>();
    }
    return yield* rescueCommits({ ...rescue, commit: head.value });
  });
