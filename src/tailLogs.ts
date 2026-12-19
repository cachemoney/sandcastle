import path from "node:path";
import { Config, Effect, Option, Queue } from "effect";
import type { Scope } from "effect";
import {
  pickInitialLog,
  resolvePinnedLogPath,
  sliceBacklog,
} from "./tailLogsCore.js";
import type { TailLogsOptions } from "./tailLogsCore.js";
import {
  clearDrainFiber,
  createFollowContext,
  pollSession,
  tryAttachInitial,
} from "./tailLogsFollow.js";
import type { FollowContext } from "./tailLogsFollow.js";
import {
  formatAttachBanner,
  formatWaitingNotice,
  resolveColorEnabled,
} from "./tailLogsFormat.js";
import {
  createStreamRenderer,
  fileExists,
  makeStdoutWriter,
  readTextFile,
  scanLogsDir,
} from "./tailLogsStream.js";

const POLL_INTERVAL_MS = 250;

const registerFollowFinalizer = (
  ctx: FollowContext,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.addFinalizer(() =>
    Effect.gen(function* () {
      yield* clearDrainFiber(ctx);
      ctx.watcher?.close();
      ctx.watcher = undefined;
      yield* ctx.renderer.flush;
    }),
  ).pipe(Effect.asVoid);

const runFollowLoop = (
  ctx: FollowContext,
  pollQueue: Queue.Queue<true>,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    const initialCandidates = ctx.isPinned
      ? []
      : yield* scanLogsDir(ctx.logsDir);
    yield* tryAttachInitial(ctx, initialCandidates);
    if (ctx.currentPath === undefined) {
      const target = ctx.pinnedPath ?? ctx.logsDir;
      ctx.writer.write(`${formatWaitingNotice(target, ctx.color)}\n`);
    }
    yield* pollSession(ctx);
    yield* Effect.sleep(`${POLL_INTERVAL_MS} millis`).pipe(
      Effect.andThen(Effect.sync(ctx.wakePoll)),
      Effect.forever,
      Effect.forkIn(ctx.scope),
    );
    const pollLoop = Queue.take(pollQueue).pipe(
      Effect.andThen(pollSession(ctx)),
      Effect.forever,
    );
    yield* Effect.raceFirst(pollLoop, ctx.writer.awaitBroken);
  });

const startFollow = (
  options: TailLogsOptions,
  logsDir: string,
  color: boolean,
): Effect.Effect<void> =>
  Effect.scoped(
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const writer = yield* makeStdoutWriter;
      const pollQueue = yield* Queue.sliding<true>(1);
      const wakePoll = (): void => {
        pollQueue.unsafeOffer(true);
      };
      const pinnedPath =
        options.file === undefined
          ? undefined
          : yield* resolvePinnedLogPath(options.file, logsDir, fileExists);
      const ctx = createFollowContext({
        options,
        logsDir,
        color,
        scope,
        writer,
        wakePoll,
        pinnedPath,
      });
      yield* registerFollowFinalizer(ctx);
      yield* runFollowLoop(ctx, pollQueue);
    }),
  );

const writeStderrLine = (text: string): Effect.Effect<void> =>
  Effect.sync(() => {
    process.stderr.write(`${text}\n`);
    process.exitCode = 1;
  });

const runNoFollow = (
  options: TailLogsOptions,
  logsDir: string,
  color: boolean,
): Effect.Effect<void> =>
  Effect.scoped(
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const writer = yield* makeStdoutWriter;
      const target =
        options.file === undefined
          ? pickInitialLog(yield* scanLogsDir(logsDir))?.path
          : yield* resolvePinnedLogPath(options.file, logsDir, fileExists);
      if (target === undefined || !(yield* fileExists(target))) {
        const msg =
          target === undefined
            ? `No run logs found in ${logsDir}.`
            : `Run log not found: ${target}`;
        yield* writeStderrLine(msg);
        return;
      }
      const content = yield* readTextFile(target);
      if (content === undefined) {
        yield* writeStderrLine(`Run log not found: ${target}`);
        return;
      }
      const filename = path.basename(target);
      const renderer = createStreamRenderer({ writer, color, scope });
      yield* renderer.reset(filename);
      writer.write(`${formatAttachBanner(filename, color)}\n`);
      yield* renderer.push(sliceBacklog(content, options.backlog));
      yield* renderer.flush;
    }),
  );

const resolveColor = (
  flag: TailLogsOptions["colorFlag"],
): Effect.Effect<boolean> =>
  Effect.gen(function* () {
    const noColorEnv = yield* Config.option(Config.string("NO_COLOR")).pipe(
      Effect.orElseSucceed(() => Option.none<string>()),
    );
    const forceColorEnv = yield* Config.option(
      Config.string("FORCE_COLOR"),
    ).pipe(Effect.orElseSucceed(() => Option.none<string>()));
    return resolveColorEnabled({
      flag,
      isTTY: process.stdout.isTTY === true,
      noColor: Option.isSome(noColorEnv),
      forceColor: Option.getOrUndefined(forceColorEnv),
    });
  });

/** Watch and pretty-print Sandcastle run logs from `.sandcastle/logs/`. */
export const runTailLogs = (options: TailLogsOptions): Effect.Effect<void> =>
  Effect.gen(function* () {
    const logsDir = path.resolve(options.dir);
    const color = yield* resolveColor(options.colorFlag);
    yield* options.follow
      ? startFollow(options, logsDir, color)
      : runNoFollow(options, logsDir, color);
  });
