import { watch } from "node:fs";
import type { FSWatcher, Stats } from "node:fs";
import { access, open, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Deferred, Effect, Exit, Fiber } from "effect";
import type { Scope } from "effect";
import { isLogContentFinished } from "./tailLogsCore.js";
import type { LogFileCandidate } from "./tailLogsCore.js";
import { formatLine } from "./tailLogsFormat.js";
import type { FormatState } from "./tailLogsFormat.js";

const PROSE_FLUSH_MS = 100;
const MAX_STATUS_TAIL_BYTES = 128 * 1024;

export interface StdoutWriter {
  readonly write: (text: string) => void;
  readonly isBroken: () => boolean;
  readonly awaitBroken: Effect.Effect<void>;
}

export interface StreamRenderer {
  readonly push: (chunk: string) => Effect.Effect<void>;
  readonly flush: Effect.Effect<void>;
  readonly reset: (filename?: string) => Effect.Effect<void>;
}

export interface StreamRendererOptions {
  readonly writer: StdoutWriter;
  readonly color: boolean;
  readonly scope: Scope.Scope;
  readonly onLine?: (rawLine: string) => Effect.Effect<void>;
}

interface RendererState {
  format: FormatState;
  filename: string | undefined;
  pending: string;
  inPartialLine: boolean;
  timerFiber: Fiber.RuntimeFiber<void> | undefined;
}

export const makeStdoutWriter = Effect.gen(function* () {
  const brokenDeferred = yield* Deferred.make<undefined>();
  let broken = process.stdout.destroyed || process.stdout.writableEnded;
  const markBroken = (): void => {
    if (broken) return;
    broken = true;
    Deferred.unsafeDone(brokenDeferred, Exit.succeed(undefined));
  };
  if (broken) yield* Deferred.succeed(brokenDeferred, undefined);
  const onError = (err: Error): void => {
    if ("code" in err && err.code === "EPIPE") {
      markBroken();
      return;
    }
    process.stdout.off("error", onError);
    process.stdout.emit("error", err);
  };
  // Keep the EPIPE handler attached past scope close: in --no-follow mode Node
  // emits buffered write EPIPE errors asynchronously after runNoFollow returns.
  yield* Effect.sync(() => {
    process.stdout.on("error", onError);
  });
  return {
    write: (text: string) => {
      if (broken || process.stdout.destroyed || process.stdout.writableEnded) {
        markBroken();
        return;
      }
      process.stdout.write(text);
    },
    isBroken: () => broken,
    awaitBroken: Deferred.await(brokenDeferred).pipe(Effect.asVoid),
  };
});

const cancelTimer = (rs: RendererState): Effect.Effect<void> =>
  Effect.suspend(() => {
    const fiber = rs.timerFiber;
    if (fiber === undefined) return Effect.void;
    rs.timerFiber = undefined;
    return Fiber.interrupt(fiber);
  });

const flushPending = (
  rs: RendererState,
  writer: StdoutWriter,
  emit: (raw: string) => Effect.Effect<void>,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    yield* cancelTimer(rs);
    if (rs.pending.length > 0) {
      const { pending, inPartialLine: inPartial } = rs;
      rs.pending = "";
      rs.inPartialLine = false;
      if (inPartial) writer.write(`${pending}\n`);
      else yield* emit(pending);
    } else if (rs.inPartialLine) {
      rs.inPartialLine = false;
      writer.write("\n");
    }
  });

const schedulePartialFlush = (
  rs: RendererState,
  writer: StdoutWriter,
  scope: Scope.Scope,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    yield* cancelTimer(rs);
    rs.timerFiber = yield* Effect.sleep(`${PROSE_FLUSH_MS} millis`).pipe(
      Effect.andThen(
        Effect.sync(() => {
          rs.timerFiber = undefined;
          if (rs.pending.length === 0) return;
          writer.write(rs.pending);
          rs.pending = "";
          rs.inPartialLine = true;
        }),
      ),
      Effect.forkIn(scope),
    );
  });

const drainCompleteLines = (
  rs: RendererState,
  writer: StdoutWriter,
  emit: (raw: string) => Effect.Effect<void>,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    let nl = rs.pending.indexOf("\n");
    while (nl !== -1) {
      const seg = rs.pending.slice(0, nl);
      rs.pending = rs.pending.slice(nl + 1);
      if (rs.inPartialLine) {
        writer.write(`${seg}\n`);
        rs.inPartialLine = false;
      } else {
        yield* emit(seg);
      }
      nl = rs.pending.indexOf("\n");
    }
  });

export const createStreamRenderer = ({
  writer,
  color,
  scope,
  onLine,
}: StreamRendererOptions): StreamRenderer => {
  const rs: RendererState = {
    format: { inSummary: false },
    filename: undefined,
    pending: "",
    inPartialLine: false,
    timerFiber: undefined,
  };
  const emit = (raw: string): Effect.Effect<void> =>
    Effect.gen(function* () {
      const clean = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      const out = formatLine(clean, rs.format, {
        color,
        filename: rs.filename,
      });
      rs.format = out.nextState;
      writer.write(`${out.formatted}\n`);
      if (onLine !== undefined) yield* onLine(clean);
    });
  return {
    push: (chunk) =>
      Effect.gen(function* () {
        yield* cancelTimer(rs);
        rs.pending += chunk;
        yield* drainCompleteLines(rs, writer, emit);
        if (rs.pending.length > 0) {
          yield* schedulePartialFlush(rs, writer, scope);
        }
      }),
    flush: flushPending(rs, writer, emit),
    reset: (nextFilename) =>
      Effect.gen(function* () {
        yield* flushPending(rs, writer, emit);
        rs.format = { inSummary: false };
        rs.filename = nextFilename;
      }),
  };
};

export const fileExists = (filePath: string): Effect.Effect<boolean> =>
  Effect.tryPromise(() => access(filePath)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );

export const safeStat = (filePath: string): Effect.Effect<Stats | undefined> =>
  Effect.tryPromise(() => stat(filePath)).pipe(
    Effect.orElseSucceed(() => undefined),
  );

export const readTextFile = (
  filePath: string,
): Effect.Effect<string | undefined> =>
  Effect.tryPromise(() => readFile(filePath, "utf8")).pipe(
    Effect.orElseSucceed(() => undefined),
  );

export const readBytes = (
  filePath: string,
  start: number,
  end: number,
): Effect.Effect<Buffer> => {
  const length = end - start;
  if (length <= 0) return Effect.succeed(Buffer.alloc(0));
  const buffer = Buffer.alloc(length);
  return Effect.acquireUseRelease(
    Effect.tryPromise(() => open(filePath, "r")),
    (handle) =>
      Effect.tryPromise(() => handle.read(buffer, 0, length, start)).pipe(
        Effect.map(({ bytesRead }) =>
          bytesRead === length ? buffer : buffer.subarray(0, bytesRead),
        ),
      ),
    (handle) =>
      Effect.tryPromise(() => handle.close()).pipe(
        Effect.orElseSucceed(() => undefined),
      ),
  ).pipe(Effect.orElseSucceed(() => Buffer.alloc(0)));
};

export const watchLogsDir = (
  logsDir: string,
  onChange: () => void,
  onError: () => void,
): Effect.Effect<FSWatcher | undefined> =>
  Effect.gen(function* () {
    if (!(yield* fileExists(logsDir))) return undefined;
    return yield* Effect.try(() => {
      const watcher = watch(logsDir, onChange);
      watcher.on("error", () => {
        watcher.close();
        onError();
      });
      return watcher;
    }).pipe(Effect.orElseSucceed(() => undefined));
  });

const readLogCandidate = (
  logsDir: string,
  name: string,
): Effect.Effect<LogFileCandidate | undefined> =>
  Effect.gen(function* () {
    if (!name.endsWith(".log")) return undefined;
    const fullPath = path.resolve(logsDir, name);
    const fileStat = yield* safeStat(fullPath);
    if (fileStat === undefined || !fileStat.isFile()) return undefined;
    const start = Math.max(0, fileStat.size - MAX_STATUS_TAIL_BYTES);
    const tail = (yield* readBytes(fullPath, start, fileStat.size)).toString(
      "utf8",
    );
    return {
      path: fullPath,
      name,
      mtimeMs: fileStat.mtimeMs,
      size: fileStat.size,
      finished: isLogContentFinished(tail),
    };
  });

export const scanLogsDir = (
  logsDir: string,
): Effect.Effect<LogFileCandidate[]> =>
  Effect.tryPromise(() => readdir(logsDir)).pipe(
    Effect.orElseSucceed(() => [] as string[]),
    Effect.flatMap((entries) =>
      Effect.all(entries.map((name) => readLogCandidate(logsDir, name))),
    ),
    Effect.map((items) =>
      items.filter((item): item is LogFileCandidate => item !== undefined),
    ),
  );
