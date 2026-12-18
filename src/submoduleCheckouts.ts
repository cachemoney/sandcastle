/**
 * Checks a host repo's submodules out into a worktree Sandcastle made for
 * it (ADR 0029).
 *
 * `git worktree add` gives the worktree each submodule's entry and an empty
 * directory. Each submodule the host repo has checked out becomes a linked
 * worktree of the submodule's own git dir, at the commit the host repo pins:
 * it has an admin dir of its own and shares the submodule's objects and
 * refs, and nothing writes the `core.worktree` the host repo's checkout
 * depends on.
 *
 * A worktree that is reused keeps what it has: a submodule worktree that is
 * clean goes back to the pinned commit, a dirty one stays where it is, and
 * a checkout that is not a submodule worktree is replaced only when it is a
 * clean checkout of the pinned commit, since only then does replacing it
 * lose nothing.
 */

import { dirname, join } from "node:path";
import type { FileSystem } from "@effect/platform";
import { Console, Effect, Option } from "effect";
import { WorktreeError, WorktreeTimeoutError, withTimeout } from "./errors.js";
import { listDir } from "./gitMountFs.js";
import { readGitLayout } from "./gitLayout.js";
import type { SandboxProvider } from "./SandboxProvider.js";
import { skipSubmoduleUpdate } from "./submoduleConfig.js";
import type { Gitlink } from "./submoduleGitDirs.js";
import { git, gitlinksOf, submoduleGitDirOf } from "./submoduleGitDirs.js";
import { deleteMoved, moveAside } from "./worktreeRemoval.js";

export interface SubmoduleCheckouts {
  readonly hostRepoDir: string;
  readonly worktreePath: string;
  /** How long the checkouts may take, as the worktree's own creation may. */
  readonly timeoutMs: number;
}

/** One submodule on its way into the worktree. */
interface Checkout extends SubmoduleCheckouts, Gitlink {
  /** The submodule's git dir, under the host repo's. */
  readonly gitDir: string;
  /** The submodule's path inside the worktree. */
  readonly checkout: string;
  readonly label: string;
}

/** What a worktree has at a submodule's path. */
type CheckoutState = "submodule-worktree" | "absent" | "other";

/**
 * Gives the worktree at `worktreePath` a checkout of each submodule the host
 * repo has checked out, at its pinned commit. A submodule the host repo
 * doesn't have checked out, or whose git dir lacks the pinned commit, is
 * left to the agent, with a log line.
 */
export const checkOutSubmodules = (
  target: SubmoduleCheckouts,
): Effect.Effect<
  void,
  WorktreeError | WorktreeTimeoutError,
  FileSystem.FileSystem
> =>
  Effect.gen(function* () {
    // The Windows git mounts keep their own assumptions (ADR 0026): nothing
    // is checked out into a worktree they will run in.
    if (process.platform === "win32") {
      return;
    }
    for (const link of yield* gitlinksOf(target.worktreePath)) {
      yield* checkOut(target, link);
    }
  }).pipe(
    withTimeout(
      target.timeoutMs,
      () =>
        new WorktreeTimeoutError({
          message: `Checking the host repo's submodules out into ${target.worktreePath} timed out after ${target.timeoutMs}ms`,
          timeoutMs: target.timeoutMs,
          path: target.worktreePath,
          operation: "create",
        }),
    ),
  );

/**
 * {@link checkOutSubmodules} for a run with `provider`. Nothing for an
 * isolated sandbox provider: it syncs a git bundle, which has no submodules.
 */
export const checkOutSubmodulesFor = (
  provider: SandboxProvider | undefined,
  target: SubmoduleCheckouts,
): Effect.Effect<
  void,
  WorktreeError | WorktreeTimeoutError,
  FileSystem.FileSystem
> => (provider?.tag === "isolated" ? Effect.void : checkOutSubmodules(target));

const checkOut = (
  target: SubmoduleCheckouts,
  link: Gitlink,
): Effect.Effect<void, WorktreeError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    const gitDir = yield* submoduleGitDirOf(target.hostRepoDir, link.path);
    const label = `Submodule '${link.path}'`;
    if (Option.isNone(gitDir)) {
      yield* Console.log(
        `${label} is not checked out in the host repo, or its git dir is not kept in the host repo's; the worktree leaves it to the agent`,
      );
      return;
    }
    const checkout: Checkout = {
      ...target,
      ...link,
      gitDir: gitDir.value,
      checkout: join(target.worktreePath, link.path),
      label,
    };
    const state = yield* stateOf(checkout);
    if (state === "submodule-worktree") {
      yield* moveToPinned(checkout);
    } else {
      if (state === "other") {
        yield* replaceCheckout(checkout);
      }
      if (!(yield* addWorktree(checkout))) {
        return;
      }
    }
    yield* skipSubmoduleUpdate(checkout.worktreePath, checkout.path);
  });

/** What the worktree has at the submodule's path (`CheckoutState`). */
const stateOf = (checkout: Checkout): Effect.Effect<CheckoutState> =>
  Effect.gen(function* () {
    const reading = yield* readGitLayout(checkout.checkout);
    if (
      reading.kind === "linked-worktree" &&
      reading.commonDir === checkout.gitDir
    ) {
      return "submodule-worktree";
    }
    if (reading.kind !== "missing") {
      return "other";
    }
    const entries = yield* listDir(checkout.checkout);
    return Option.getOrElse(entries, () => []).length === 0
      ? "absent"
      : "other";
  });

/** Checks the pinned commit out as a linked worktree of the submodule's git dir; `false` when the git dir lacks it. */
const addWorktree = (
  checkout: Checkout,
): Effect.Effect<boolean, WorktreeError> =>
  git(
    ["worktree", "add", "--detach", checkout.checkout, checkout.commit],
    join(checkout.hostRepoDir, checkout.path),
  ).pipe(
    Effect.as(true),
    Effect.catchIf(
      (e) => e.message.includes("invalid reference"),
      () =>
        Console.log(
          `${checkout.label} has no commit ${checkout.commit} in its git dir; the worktree leaves it to the agent`,
        ).pipe(Effect.as(false)),
    ),
  );

/** Moves a submodule worktree that is clean to the pinned commit; a dirty one stays. */
const moveToPinned = (checkout: Checkout): Effect.Effect<void, WorktreeError> =>
  Effect.gen(function* () {
    const at = (yield* git(["rev-parse", "HEAD"], checkout.checkout)).trim();
    if (at === checkout.commit) {
      return;
    }
    const status = yield* git(["status", "--porcelain"], checkout.checkout);
    if (status.trim() !== "") {
      yield* Console.warn(
        `${checkout.label} in the worktree has uncommitted changes, so it stays at ${at.slice(0, 7)}; the worktree pins ${checkout.commit.slice(0, 7)}`,
      );
      return;
    }
    yield* git(["checkout", "--detach", checkout.commit], checkout.checkout);
    yield* Console.log(
      `Moved ${checkout.label} in the worktree to the commit the worktree pins`,
    );
  });

/** Deletes a checkout that is no submodule worktree, once it holds nothing. */
const replaceCheckout = (
  checkout: Checkout,
): Effect.Effect<void, WorktreeError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    yield* assertPristine(checkout);
    // Beside the worktrees, out of a sandbox's reach, as the worktree itself goes.
    yield* moveAside(checkout.checkout, dirname(checkout.worktreePath)).pipe(
      Effect.flatMap(deleteMoved),
    );
  });

/**
 * Whether the checkout holds nothing beyond the pinned commit: it is at that
 * commit, with nothing uncommitted, and, when it is a repository of its own,
 * every ref in it names that commit. One that shares the submodule's git dir
 * can hold nothing of its own.
 */
const holdsNothingElse = (
  checkout: Checkout,
): Effect.Effect<boolean, WorktreeError> =>
  Effect.gen(function* () {
    const at = yield* git(["rev-parse", "HEAD"], checkout.checkout).pipe(
      Effect.orElseSucceed(() => ""),
    );
    const status = yield* git(
      ["status", "--porcelain"],
      checkout.checkout,
    ).pipe(Effect.orElseSucceed(() => "unknown"));
    if (at.trim() !== checkout.commit || status.trim() !== "") {
      return false;
    }
    if ((yield* readGitLayout(checkout.checkout)).kind !== "directory") {
      return true;
    }
    const refs = yield* git(
      ["for-each-ref", "--format=%(objectname)"],
      checkout.checkout,
    ).pipe(Effect.orElseSucceed(() => "unknown"));
    return refs
      .trim()
      .split("\n")
      .filter((sha) => sha !== "")
      .every((sha) => sha.trim() === checkout.commit);
  });

/** Fails unless the checkout holds nothing beyond the pinned commit. */
const assertPristine = (
  checkout: Checkout,
): Effect.Effect<void, WorktreeError> =>
  Effect.gen(function* () {
    if (!(yield* holdsNothingElse(checkout))) {
      return yield* new WorktreeError({
        message: `${checkout.checkout} is not a submodule worktree Sandcastle made, and it holds more than the commit the worktree pins (${checkout.commit.slice(0, 7)}). Its work would be lost if Sandcastle replaced it. Commit or merge it elsewhere, or remove the directory, then run again.`,
      });
    }
  });
