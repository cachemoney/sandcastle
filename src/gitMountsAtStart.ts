/**
 * The mounts a bind-mount sandbox starts with, and which of them may vanish.
 *
 * `protectGitControlFiles` guards the git files of every linked worktree of
 * the repo, not just the sandbox's own: they all sit in the shared `.git` the
 * sandbox can write. But another worktree can be removed while this sandbox
 * runs (a sibling run finishing), so the mounts inside its admin dir are
 * optional: a provider skips one whose host path has gone. The sandbox's own
 * admin dir is not optional.
 */

import { join, relative, isAbsolute } from "node:path";
import { Effect, Option } from "effect";
import { listDir, realPath, statOf } from "./gitMountFs.js";
import { protectGitControlFiles } from "./protectGitMounts.js";
import type { GitMount } from "./protectGitMounts.js";
import { readGitLayout } from "./gitLayout.js";
import { modulesUnder, worktreeRecordsOf } from "./submoduleGitDirs.js";

const isWithin = (child: string, parent: string): boolean => {
  const rel = relative(parent, child);
  return !rel.startsWith("..") && !isAbsolute(rel);
};

/**
 * The real common dir of the repo, linked worktree or absorbed submodule at
 * `dir` (`gitLayout.ts`), and the admin dir that is its own, which only a
 * linked worktree has.
 */
export const gitDirsOf = (dir: string) =>
  Effect.map(readGitLayout(dir), (reading) => ({
    commonDir:
      reading.kind === "missing" ||
      reading.kind === "other" ||
      reading.kind === "invalid"
        ? Option.none<string>()
        : Option.some(reading.commonDir),
    ownAdminDir:
      reading.kind === "linked-worktree"
        ? Option.some(reading.gitDir)
        : Option.none<string>(),
  }));

/** The real path of each linked worktree's record under `commonDir`. */
export const worktreeRecordDirsOf = (commonDir: string) =>
  Effect.gen(function* () {
    const worktrees = join(commonDir, "worktrees");
    const records: string[] = [];
    for (const name of Option.getOrElse(yield* listDir(worktrees), () => [])) {
      const real = yield* realPath(join(worktrees, name));
      const stat = Option.isSome(real)
        ? yield* statOf(real.value)
        : Option.none();
      if (
        Option.isSome(real) &&
        Option.isSome(stat) &&
        stat.value.isDirectory()
      ) {
        records.push(real.value);
      }
    }
    return records;
  });

/** The real admin dir of each linked worktree but the one at `dir`, of the repo and of each of its submodules. */
const otherAdminDirsOf = (dir: string) =>
  Effect.gen(function* () {
    const { commonDir, ownAdminDir } = yield* gitDirsOf(dir);
    if (Option.isNone(commonDir)) {
      return [];
    }
    const others: string[] = [];
    for (const real of yield* worktreeRecordDirsOf(commonDir.value)) {
      if (!Option.contains(ownAdminDir, real)) {
        others.push(real);
      }
    }
    // The same for the submodules: a submodule worktree of another worktree
    // goes when that worktree does.
    const here = yield* realPath(dir);
    for (const gitDir of yield* modulesUnder(commonDir.value)) {
      for (const record of yield* worktreeRecordsOf(gitDir)) {
        const inside =
          Option.isSome(record.checkout) &&
          Option.isSome(here) &&
          isWithin(record.checkout.value, here.value);
        if (!inside) {
          others.push(record.adminDir);
        }
      }
    }
    return others;
  });

/**
 * Marks each mount inside another linked worktree's admin dir `optional`:
 * the overlays on its git files, and the anchor on the dir itself. The
 * `worktrees` dir above them stays required, as the sandbox's own needs it.
 */
const markOtherWorktreesOptional = (
  mounts: readonly GitMount[],
  worktreeOrRepoPath: string,
): Effect.Effect<GitMount[]> =>
  Effect.gen(function* () {
    const others = yield* otherAdminDirsOf(worktreeOrRepoPath);
    return mounts.map((m) =>
      others.some((dir) => isWithin(m.hostPath, dir))
        ? { ...m, optional: true }
        : m,
    );
  });

/**
 * `mounts` without each optional one whose host path has gone since it was
 * collected. A provider that starts the sandbox once, like `docker()`, never
 * sees it; `bwrap()`, which starts bwrap again on every exec, skips one that
 * goes later itself.
 */
const withoutVanishedMounts = (mounts: readonly GitMount[]) =>
  Effect.gen(function* () {
    const kept: GitMount[] = [];
    for (const mount of mounts) {
      if (
        mount.optional !== true ||
        Option.isSome(yield* statOf(mount.hostPath))
      ) {
        kept.push(mount);
      }
    }
    return kept;
  });

/**
 * The mounts a bind-mount sandbox starts with: `mounts`, with the git
 * control files read-only (`protectGitControlFiles`), the mounts in other
 * worktrees' admin dirs optional, and each optional one already gone left out.
 */
export const gitMountsAtStart = (
  mounts: readonly GitMount[],
  worktreeOrRepoPath: string,
): Effect.Effect<GitMount[]> =>
  protectGitControlFiles(mounts, worktreeOrRepoPath).pipe(
    Effect.flatMap((protectedMounts) =>
      markOtherWorktreesOptional(protectedMounts, worktreeOrRepoPath),
    ),
    Effect.flatMap(withoutVanishedMounts),
  );
