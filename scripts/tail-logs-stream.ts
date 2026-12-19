import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readSync,
  statSync,
  watch,
} from "node:fs";
import type { FSWatcher, Stats } from "node:fs";
import path from "node:path";
import type { StringDecoder } from "node:string_decoder";
import { isLogContentFinished } from "./tail-logs-core.ts";
import type { LogFileCandidate, TailLogsOptions } from "./tail-logs-core.ts";
import { formatLine } from "./tail-logs-format.ts";
import type { FormatState } from "./tail-logs-format.ts";

const PROSE_FLUSH_MS = 100;
const MAX_STATUS_TAIL_BYTES = 128 * 1024;

export interface StreamRenderer {
  readonly push: (chunk: string) => void;
  readonly flush: () => void;
  readonly reset: (filename?: string) => void;
}

interface RendererState {
  format: FormatState;
  filename: string | undefined;
  pending: string;
  inPartialLine: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export const writeStdout = (text: string): void => {
  process.stdout.write(text);
};

export const clearTimer = (
  timer: ReturnType<typeof setTimeout> | undefined,
): void => {
  if (timer !== undefined) clearTimeout(timer);
};

const flushPending = (rs: RendererState, emit: (raw: string) => void): void => {
  clearTimer(rs.timer);
  rs.timer = undefined;
  if (rs.pending.length > 0) {
    if (rs.inPartialLine) writeStdout(`${rs.pending}\n`);
    else emit(rs.pending);
    rs.pending = "";
    rs.inPartialLine = false;
  } else if (rs.inPartialLine) {
    writeStdout("\n");
    rs.inPartialLine = false;
  }
};

const schedulePartialFlush = (rs: RendererState): void => {
  clearTimer(rs.timer);
  rs.timer = setTimeout(() => {
    rs.timer = undefined;
    if (rs.pending.length === 0) return;
    writeStdout(rs.pending);
    rs.pending = "";
    rs.inPartialLine = true;
  }, PROSE_FLUSH_MS);
};

const drainCompleteLines = (
  rs: RendererState,
  emit: (raw: string) => void,
): void => {
  let nl = rs.pending.indexOf("\n");
  while (nl !== -1) {
    const seg = rs.pending.slice(0, nl);
    rs.pending = rs.pending.slice(nl + 1);
    if (rs.inPartialLine) {
      writeStdout(`${seg}\n`);
      rs.inPartialLine = false;
    } else {
      emit(seg);
    }
    nl = rs.pending.indexOf("\n");
  }
};

export const createStreamRenderer = (
  color: boolean,
  onLine?: (rawLine: string) => void,
): StreamRenderer => {
  const rs: RendererState = {
    format: { inSummary: false },
    filename: undefined,
    pending: "",
    inPartialLine: false,
    timer: undefined,
  };
  const emit = (raw: string): void => {
    const clean = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const out = formatLine(clean, rs.format, { color, filename: rs.filename });
    rs.format = out.nextState;
    writeStdout(`${out.formatted}\n`);
    onLine?.(clean);
  };
  return {
    push: (chunk) => {
      clearTimer(rs.timer);
      rs.timer = undefined;
      rs.pending += chunk;
      drainCompleteLines(rs, emit);
      if (rs.pending.length > 0) schedulePartialFlush(rs);
    },
    flush: () => {
      flushPending(rs, emit);
    },
    reset: (nextFilename) => {
      flushPending(rs, emit);
      rs.format = { inSummary: false };
      rs.filename = nextFilename;
    },
  };
};

export const readBytes = (
  filePath: string,
  start: number,
  end: number,
): Buffer => {
  const length = end - start;
  if (length <= 0) return Buffer.alloc(0);
  const buffer = Buffer.alloc(length);
  const fd = openSync(filePath, "r");
  try {
    const read = readSync(fd, buffer, 0, length, start);
    return read === length ? buffer : buffer.subarray(0, read);
  } finally {
    closeSync(fd);
  }
};

export const safeStat = (filePath: string): Stats | undefined => {
  try {
    return statSync(filePath);
  } catch {
    return undefined;
  }
};

export const watchLogsDir = (
  logsDir: string,
  onChange: () => void,
  onError: () => void,
): FSWatcher | undefined => {
  if (!existsSync(logsDir)) return undefined;
  try {
    const watcher = watch(logsDir, onChange);
    watcher.on("error", () => {
      watcher.close();
      onError();
    });
    return watcher;
  } catch {
    return undefined;
  }
};

export interface FollowContext {
  readonly options: TailLogsOptions;
  readonly logsDir: string;
  readonly color: boolean;
  readonly isPinned: boolean;
  readonly pinnedPath: string | undefined;
  readonly renderer: StreamRenderer;
  currentPath: string | undefined;
  offset: number;
  inode: number | undefined;
  decoder: StringDecoder;
  runFinished: boolean;
  readyToSwitch: boolean;
  drainTimer: ReturnType<typeof setTimeout> | undefined;
  watcher: FSWatcher | undefined;
  pollInterval: ReturnType<typeof setInterval> | undefined;
  stopped: boolean;
  readonly knownMtimes: Map<string, number>;
  readonly announcedParallel: Set<string>;
}

export const scanLogsDir = (logsDir: string): LogFileCandidate[] => {
  let entries: string[];
  try {
    entries = readdirSync(logsDir);
  } catch {
    return [];
  }
  const out: LogFileCandidate[] = [];
  for (const name of entries) {
    if (!name.endsWith(".log")) continue;
    const fullPath = path.resolve(logsDir, name);
    const stat = safeStat(fullPath);
    if (stat === undefined || !stat.isFile()) continue;
    const start = Math.max(0, stat.size - MAX_STATUS_TAIL_BYTES);
    const tail = readBytes(fullPath, start, stat.size).toString("utf8");
    out.push({
      path: fullPath,
      name,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      finished: isLogContentFinished(tail),
    });
  }
  return out;
};
