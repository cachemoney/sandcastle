import type { FSWatcher } from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import { Effect, Fiber } from "effect";
import type { Scope } from "effect";
import {
  isLogContentFinished,
  isRunStartedLine,
  isRunTerminalLine,
  pickInitialLog,
  pickNextLog,
  sliceBacklog,
} from "./tailLogsCore.js";
import type {
  BacklogMode,
  LogFileCandidate,
  TailLogsOptions,
} from "./tailLogsCore.js";
import {
  formatAttachBanner,
  formatParallelNotice,
  formatSwitchBanner,
} from "./tailLogsFormat.js";
import {
  createStreamRenderer,
  fileExists,
  readBytes,
  safeStat,
  scanLogsDir,
  watchLogsDir,
} from "./tailLogsStream.js";
import type { StdoutWriter, StreamRenderer } from "./tailLogsStream.js";

export interface FollowContext {
  readonly options: TailLogsOptions;
  readonly logsDir: string;
  readonly color: boolean;
  readonly scope: Scope.Scope;
  readonly writer: StdoutWriter;
  readonly isPinned: boolean;
  readonly pinnedPath: string | undefined;
  readonly renderer: StreamRenderer;
  readonly wakePoll: () => void;
  currentPath: string | undefined;
  offset: number;
  inode: number | undefined;
  decoder: StringDecoder;
  runFinished: boolean;
  readyToSwitch: boolean;
  drainFiber: Fiber.RuntimeFiber<void> | undefined;
  watcher: FSWatcher | undefined;
  readonly knownMtimes: Map<string, number>;
  readonly announcedParallel: Set<string>;
}

const DRAIN_WINDOW_MS = 300;

const recordMtimes = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): void => {
  for (const c of candidates) ctx.knownMtimes.set(c.path, c.mtimeMs);
};

export const clearDrainFiber = (ctx: FollowContext): Effect.Effect<void> =>
  Effect.suspend(() => {
    const fiber = ctx.drainFiber;
    if (fiber === undefined) return Effect.void;
    ctx.drainFiber = undefined;
    return Fiber.interrupt(fiber);
  });

const attachFile = (
  ctx: FollowContext,
  targetPath: string,
  backlog: BacklogMode,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    const fileStat = yield* safeStat(targetPath);
    if (fileStat === undefined) return;
    const isSwitch = ctx.currentPath !== undefined;
    yield* clearDrainFiber(ctx);
    const filename = path.basename(targetPath);
    const content = (yield* readBytes(targetPath, 0, fileStat.size)).toString(
      "utf8",
    );
    ctx.currentPath = targetPath;
    ctx.offset = fileStat.size;
    ctx.inode = fileStat.ino;
    ctx.decoder = new StringDecoder("utf8");
    ctx.runFinished = isLogContentFinished(content);
    ctx.readyToSwitch = ctx.runFinished;
    ctx.announcedParallel.clear();
    ctx.knownMtimes.set(targetPath, fileStat.mtimeMs);
    yield* ctx.renderer.reset(filename);
    const banner = isSwitch
      ? formatSwitchBanner(filename, ctx.color)
      : formatAttachBanner(filename, ctx.color);
    ctx.writer.write(`${banner}\n`);
    yield* ctx.renderer.push(sliceBacklog(content, backlog));
    yield* ctx.renderer.flush;
  });

const trySwitch = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): Effect.Effect<boolean> =>
  Effect.gen(function* () {
    if (ctx.currentPath === undefined) return false;
    const next = pickNextLog(ctx.currentPath, candidates, ctx.knownMtimes);
    if (next === undefined) return false;
    yield* attachFile(ctx, next.path, { kind: "latest-run" });
    return true;
  });

const announceParallel = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): void => {
  for (const c of candidates) {
    if (c.path === ctx.currentPath) continue;
    const prev = ctx.knownMtimes.get(c.path) ?? 0;
    if (c.mtimeMs > prev && !ctx.announcedParallel.has(c.path)) {
      ctx.announcedParallel.add(c.path);
      ctx.writer.write(`${formatParallelNotice(c.name, ctx.color)}\n`);
    }
  }
};

const scheduleDrain = (ctx: FollowContext): Effect.Effect<void> =>
  Effect.gen(function* () {
    yield* clearDrainFiber(ctx);
    ctx.drainFiber = yield* Effect.sleep(`${DRAIN_WINDOW_MS} millis`).pipe(
      Effect.andThen(
        Effect.sync(() => {
          ctx.drainFiber = undefined;
          ctx.readyToSwitch = true;
          ctx.wakePoll();
        }),
      ),
      Effect.forkIn(ctx.scope),
    );
  });

const handleStreamLine = (
  ctx: FollowContext,
  rawLine: string,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (isRunStartedLine(rawLine)) {
      yield* clearDrainFiber(ctx);
      ctx.runFinished = false;
      ctx.readyToSwitch = false;
      ctx.announcedParallel.clear();
    } else if (isRunTerminalLine(rawLine)) {
      ctx.runFinished = true;
      yield* scheduleDrain(ctx);
    } else if (ctx.runFinished && !ctx.readyToSwitch) {
      yield* scheduleDrain(ctx);
    }
  });

const pollCurrentFile = (ctx: FollowContext): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (ctx.currentPath === undefined) return;
    const fileStat = yield* safeStat(ctx.currentPath);
    if (fileStat === undefined) return;
    if (ctx.inode !== fileStat.ino || fileStat.size < ctx.offset) {
      ctx.offset = 0;
      ctx.inode = fileStat.ino;
      ctx.decoder = new StringDecoder("utf8");
    }
    if (fileStat.size <= ctx.offset) return;
    const chunk = yield* readBytes(ctx.currentPath, ctx.offset, fileStat.size);
    ctx.offset = fileStat.size;
    ctx.knownMtimes.set(ctx.currentPath, fileStat.mtimeMs);
    yield* ctx.renderer.push(ctx.decoder.write(chunk));
  });

export const tryAttachInitial = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (ctx.pinnedPath !== undefined) {
      if (yield* fileExists(ctx.pinnedPath)) {
        yield* attachFile(ctx, ctx.pinnedPath, ctx.options.backlog);
      }
      return;
    }
    const initial = pickInitialLog(candidates);
    if (initial !== undefined) {
      yield* attachFile(ctx, initial.path, ctx.options.backlog);
      recordMtimes(ctx, candidates);
    }
  });

const ensureWatcher = (ctx: FollowContext): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (ctx.watcher !== undefined) return;
    ctx.watcher = yield* watchLogsDir(ctx.logsDir, ctx.wakePoll, () => {
      ctx.watcher = undefined;
    });
  });

export const pollSession = (ctx: FollowContext): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (ctx.writer.isBroken()) return;
    yield* ensureWatcher(ctx);
    if (ctx.currentPath === undefined) {
      const candidates = ctx.isPinned ? [] : yield* scanLogsDir(ctx.logsDir);
      yield* tryAttachInitial(ctx, candidates);
      return;
    }
    yield* pollCurrentFile(ctx);
    if (ctx.isPinned) return;
    const candidates = yield* scanLogsDir(ctx.logsDir);
    if (ctx.readyToSwitch) {
      if (yield* trySwitch(ctx, candidates)) return;
    } else {
      announceParallel(ctx, candidates);
    }
    recordMtimes(ctx, candidates);
  });

export const createFollowContext = (params: {
  readonly options: TailLogsOptions;
  readonly logsDir: string;
  readonly color: boolean;
  readonly scope: Scope.Scope;
  readonly writer: StdoutWriter;
  readonly wakePoll: () => void;
  readonly pinnedPath: string | undefined;
}): FollowContext => {
  const ctx: FollowContext = {
    options: params.options,
    logsDir: params.logsDir,
    color: params.color,
    scope: params.scope,
    writer: params.writer,
    isPinned: params.options.file !== undefined,
    pinnedPath: params.pinnedPath,
    renderer: createStreamRenderer({
      writer: params.writer,
      color: params.color,
      scope: params.scope,
      onLine: (line) => handleStreamLine(ctx, line),
    }),
    wakePoll: params.wakePoll,
    currentPath: undefined,
    offset: 0,
    inode: undefined,
    decoder: new StringDecoder("utf8"),
    runFinished: false,
    readyToSwitch: false,
    drainFiber: undefined,
    watcher: undefined,
    knownMtimes: new Map(),
    announcedParallel: new Set(),
  };
  return ctx;
};
