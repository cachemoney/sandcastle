/**
 * Removes a worktree Sandcastle made together with the submodule worktrees
 * inside it (ADR 0029).
 *
 * Each submodule worktree's commits are kept on a branch first, and one with
 * uncommitted changes keeps the worktree, since a branch can't keep those.
 * Then the worktree goes as `worktreeRemoval.ts` removes it, and only then
 * each submodule worktree's record: by then its checkout is gone, and the
 * record is moved aside and deleted as the worktree's own record is, never
 * where a sandbox could still write it. A failure before that leaves both.
 */

import { basename, dirname, relative } from "node:path";
import type { FileSystem } from "@effect/platform";
import { Console, Effect, Option } from "effect";
import { WorktreeError } from "./errors.js";
import type { SubmoduleWorktree } from "./submoduleGitDirs.js";
import { git, submoduleWorktreesIn } from "./submoduleGitDirs.js";
import { readGitLayout } from "./gitLayout.js";
import { rescueCommits } from "./submoduleRescue.js";
import { tidySubmodules } from "./submoduleTidy.js";
import { checkedAdminRoot, recordsAsideDir } from "./worktreeRecords.js";
import {
  deleteMoved,
  moveAside,
  pruneRecords,
  removeWorktree,
} from "./worktreeRemoval.js";

export { removeOrphan } from "./worktreeRemoval.js";

/** Whether the checkout's `.git` still leads to the record git keeps of it. */
const leadsToItsRecord = (
  submoduleWorktree: SubmoduleWorktree,
): Effect.Effect<boolean> =>
  Effect.map(readGitLayout(submoduleWorktree.checkout), (reading) =>
    reading.kind === "linked-worktree"
      ? reading.gitDir === submoduleWorktree.adminDir &&
        reading.commonDir === submoduleWorktree.gitDir
      : false,
  );

/**
 * Keeps what a submodule worktree of the worktree at `worktreePath` made:
 * its commits on a branch of the submodule. Fails, so that the worktree is
 * kept, when it has uncommitted changes.
 */
const keepCommitsOf = (
  worktreePath: string,
  submoduleWorktree: SubmoduleWorktree,
): Effect.Effect<void, WorktreeError> =>
  Effect.gen(function* () {
    const { checkout } = submoduleWorktree;
    if ((yield* git(["status", "--porcelain"], checkout)).trim() !== "") {
      return yield* new WorktreeError({
        message: `${checkout} has uncommitted changes`,
      });
    }
    const rescued = yield* rescueCommits({
      cwd: checkout,
      commit: (yield* git(["rev-parse", "HEAD"], checkout)).trim(),
      path: relative(worktreePath, checkout),
      worktree: basename(worktreePath),
    });
    if (Option.isSome(rescued)) {
      yield* Console.warn(
        `Kept the commits of the submodule worktree ${checkout} on branch '${rescued.value}' of its submodule`,
      );
    }
  });

/** The records that were left for `git worktree prune`, by a message naming each. */
const leaveRecord = (
  submoduleWorktree: SubmoduleWorktree,
): Effect.Effect<void> =>
  Console.warn(
    `Left the record ${submoduleWorktree.adminDir}: ${submoduleWorktree.checkout} no longer leads to it. \`git worktree prune\` in the submodule removes it.`,
  );

/** Deletes each record once its checkout is gone, as the worktree's own record goes. */
const forgetRecords = (
  worktreePath: string,
  records: readonly SubmoduleWorktree[],
): Effect.Effect<void, WorktreeError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    if (records.length === 0) {
      return;
    }
    const repoDir = dirname(dirname(dirname(worktreePath)));
    const aside = yield* recordsAsideDir(
      repoDir,
      yield* checkedAdminRoot(repoDir),
    );
    for (const { adminDir } of records) {
      yield* moveAside(adminDir, aside).pipe(
        Effect.flatMap(deleteMoved),
        Effect.catchAll((e) => Console.warn(`Kept ${adminDir}: ${e.message}`)),
      );
    }
  });

/**
 * What `git worktree remove --force` does to `<repo>/.sandcastle/worktrees/<name>`
 * (`worktreeRemoval.ts`), and the same to each submodule worktree inside it:
 * deletes the worktree and its records, unless one has work to keep. Fails
 * with everything in place when it can't.
 */
export const removeWorktreeAndSubmodules = (
  worktreePath: string,
): Effect.Effect<void, WorktreeError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    const kept: SubmoduleWorktree[] = [];
    for (const found of yield* submoduleWorktreesIn(worktreePath)) {
      if (yield* leadsToItsRecord(found)) {
        yield* keepCommitsOf(worktreePath, found);
        kept.push(found);
      } else {
        yield* leaveRecord(found);
      }
    }
    yield* removeWorktree(worktreePath);
    yield* forgetRecords(worktreePath, kept);
  });

/** Prunes stale worktree records and tidies submodule git dirs. */
export const pruneRecordsAndSubmodules = (
  repoDir: string,
): Effect.Effect<void, WorktreeError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    yield* pruneRecords(repoDir);
    yield* tidySubmodules(repoDir);
  });
