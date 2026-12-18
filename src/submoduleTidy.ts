/**
 * What the start of a run does for the submodules of the host repo
 * (ADR 0029): repairs the `core.worktree` the host repo's checkout of each
 * depends on, and prunes the records of submodule worktrees a killed run,
 * or a worktree removed by hand, left behind, keeping their commits first.
 *
 * The prune mirrors `worktreeRemoval.ts`: git says which records it would
 * prune, each is checked again, and it is moved aside and deleted, never
 * deleted where a sandbox could still write it. The records are moved beside
 * the host repo's worktrees, not into the submodule's checkout, which the
 * host repo tracks.
 */

import { join } from "node:path";
import { Console, Effect, Option } from "effect";
import { hostGitOutput } from "./hostGit.js";
import { repairCoreWorktree } from "./submoduleConfig.js";
import type { HostSubmodule } from "./submoduleConfig.js";
import { gitlinksOf, submoduleGitDirOf } from "./submoduleGitDirs.js";
import { rescueRecord } from "./submoduleRescue.js";
import {
  candidateNames,
  checkedAdminRoot,
  isPrunable,
  recordsAsideDir,
  toWorktreeError,
} from "./worktreeRecords.js";
import { deleteMoved, moveAside } from "./worktreeRemoval.js";

/** The records git would prune from the submodule's git dir, each checked again. */
const staleRecordsIn = (gitDir: string, submodule: HostSubmodule) =>
  Effect.gen(function* () {
    const { stdout, stderr } = yield* hostGitOutput(
      ["worktree", "prune", "--dry-run", "--verbose"],
      join(submodule.hostRepoDir, submodule.path),
    ).pipe(Effect.mapError(toWorktreeError));
    const lines = `${stdout}\n${stderr}`.split(/\r?\n/u);
    const candidates = new Set(lines.flatMap((line) => candidateNames(line)));
    const stale: string[] = [];
    for (const name of candidates) {
      if (yield* isPrunable(join(gitDir, "worktrees"), name)) {
        stale.push(name);
      }
    }
    return stale;
  });

/** Deletes the stale records of the submodule's git dir, keeping what they hold first. */
const pruneRecordsOf = (gitDir: string, submodule: HostSubmodule) =>
  Effect.gen(function* () {
    const stale = yield* staleRecordsIn(gitDir, submodule);
    if (stale.length === 0) {
      return;
    }
    const aside = yield* recordsAsideDir(
      submodule.hostRepoDir,
      yield* checkedAdminRoot(submodule.hostRepoDir),
    );
    for (const name of stale) {
      const record = join(gitDir, "worktrees", name);
      const rescued = yield* rescueRecord(record, {
        cwd: join(submodule.hostRepoDir, submodule.path),
        path: submodule.path,
        worktree: name,
      });
      if (Option.isSome(rescued)) {
        yield* Console.warn(
          `Kept the commits of a submodule worktree of '${submodule.path}' (record ${name}) on branch '${rescued.value}' of the submodule`,
        );
      }
      yield* moveAside(record, aside).pipe(
        Effect.flatMap(deleteMoved),
        Effect.catchAll((e) => Console.warn(`Kept ${record}: ${e.message}`)),
      );
    }
  });

/**
 * Repairs what a submodule's git dir lost since the last run, for each
 * submodule the host repo has checked out into its git dir: the
 * `core.worktree` its checkout depends on, and the records of submodule
 * worktrees that no longer exist.
 */
export const tidySubmodules = (hostRepoDir: string) =>
  Effect.gen(function* () {
    // Nothing was checked out into a worktree on Windows
    // (`submoduleCheckouts.ts`), so there is nothing to tidy.
    if (process.platform === "win32") {
      return;
    }
    for (const link of yield* gitlinksOf(hostRepoDir)) {
      const gitDir = yield* submoduleGitDirOf(hostRepoDir, link.path);
      if (Option.isNone(gitDir)) {
        continue;
      }
      const submodule: HostSubmodule = { hostRepoDir, path: link.path };
      yield* repairCoreWorktree(submodule);
      yield* pruneRecordsOf(gitDir.value, submodule);
    }
  });
