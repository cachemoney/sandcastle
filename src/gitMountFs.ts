/**
 * The node fs calls `protectGitMounts.ts` and `gitMountsAtStart.ts` make, as
 * Effects that never fail: any error becomes `None`, as missing git metadata
 * is skipped there.
 */

import type { Stats } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { Effect, Option } from "effect";
import { hostRealpath } from "./hostRealpath.js";

/** A node fs call as an Effect; any error becomes `None`. */
const attempt = <A>(
  call: (done: (error: Error | null, value: A) => void) => void,
): Effect.Effect<Option.Option<A>> =>
  Effect.async((resume) => {
    call((error, value) => {
      resume(
        Effect.succeed(error === null ? Option.some(value) : Option.none()),
      );
    });
  });

/** `realpath`, as {@link hostRealpath} resolves it. */
export const realPath = (p: string) =>
  attempt<string>((done) => {
    hostRealpath(p, done);
  });

/** A UTF-8 file's text. */
export const readText = (p: string) =>
  attempt<string>((done) => {
    readFile(p, "utf8", done);
  });

/** `lstat`: a symlink is not followed. */
export const statOf = (p: string) =>
  attempt<Stats>((done) => {
    lstat(p, done);
  });

/** Whether `dir` is a standalone git directory (submodule / `--separate-git-dir`). */
export const isStandaloneGitDir = (dir: string) =>
  Effect.gen(function* () {
    const headStat = yield* statOf(join(dir, "HEAD"));
    if (Option.isNone(headStat) || !headStat.value.isFile()) {
      return false;
    }
    if (basename(dirname(dir)) !== "worktrees") {
      return true;
    }
    const objectsStat = yield* statOf(join(dir, "objects"));
    return Option.isSome(objectsStat) && objectsStat.value.isDirectory();
  });

/**
 * Classifies the resolved git dir of a `.git` pointer file as either a
 * standalone git dir (submodule / `--separate-git-dir`) or a linked worktree.
 */
export const resolveGitPointerDirs = (gitDir: string) =>
  Effect.gen(function* () {
    const commondirFile = join(gitDir, "commondir");
    const commondir = yield* readText(commondirFile);
    if (Option.isSome(commondir)) {
      const commonDir = yield* realPath(
        resolve(gitDir, commondir.value.trim()),
      );
      return {
        commondirFile,
        hasCommondir: true,
        commonDir,
        standalone: Option.contains(commonDir, gitDir),
      };
    }
    const standalone = yield* isStandaloneGitDir(gitDir);
    return {
      commondirFile,
      hasCommondir: false,
      commonDir: standalone ? Option.some(gitDir) : Option.none<string>(),
      standalone,
    };
  });

/** `mkdir -p`. */
export const ensureDir = (p: string) =>
  attempt<string | undefined>((done) => {
    mkdir(p, { recursive: true }, done);
  });

/** A dir's entry names. */
export const listDir = (p: string) =>
  attempt<string[]>((done) => {
    readdir(p, done);
  });

/**
 * Creates `p` holding `contents` (empty by default) if nothing is there.
 * Anything already there, a symlink included, is left as it is (`wx`
 * neither follows nor truncates).
 */
export const ensureFile = (p: string, contents = "") =>
  attempt<undefined>((done) => {
    writeFile(p, contents, { flag: "wx" }, (error) => {
      done(error, undefined);
    });
  });

/**
 * Replaces `p` with a new file holding `contents`, by writing a fresh file
 * beside it and renaming it over `p`, so a symlink at `p` is replaced, not
 * followed.
 */
export const replaceFile = (p: string, contents: string) =>
  attempt<undefined>((done) => {
    const temp = `${p}.${randomUUID()}.tmp`;
    writeFile(temp, contents, { flag: "wx" }, (writeError) => {
      if (writeError !== null) {
        done(writeError, undefined);
        return;
      }
      rename(temp, p, (renameError) => {
        if (renameError === null) {
          done(null, undefined);
          return;
        }
        unlink(temp, () => {
          done(renameError, undefined);
        });
      });
    });
  });
