import path from "node:path";
import { classifyLine } from "./tail-logs-format.ts";
import type { ColorFlag } from "./tail-logs-format.ts";

export const DEFAULT_LOGS_DIR = ".sandcastle/logs";
export const DEFAULT_FALLBACK_LINES = 50;

export const USAGE_TEXT = [
  "Usage: npm run logs -- [options] [file]",
  "",
  `Watch and pretty-print Sandcastle run logs from ${DEFAULT_LOGS_DIR}/.`,
  "",
  "Arguments:",
  "  file              Pin a specific run log file (disables auto-switching)",
  "",
  "Options:",
  "  --all             Print the entire file instead of starting at the latest run",
  "  -n, --lines <N>   Start from the last N lines",
  `  --dir <path>      Override logs directory (default: ${DEFAULT_LOGS_DIR})`,
  "  --no-follow       Pretty-print the selected log and exit",
  "  --color           Force ANSI colors on",
  "  --no-color        Disable ANSI colors",
  "  -h, --help        Show this help message",
  "",
].join("\n");

export type BacklogMode =
  | { readonly kind: "latest-run" }
  | { readonly kind: "all" }
  | { readonly kind: "lines"; readonly count: number };

export interface TailLogsOptions {
  readonly file?: string;
  readonly dir: string;
  readonly backlog: BacklogMode;
  readonly follow: boolean;
  readonly colorFlag: ColorFlag;
}

export type ParseResult =
  | { readonly ok: true; readonly help: true }
  | {
      readonly ok: true;
      readonly help: false;
      readonly options: TailLogsOptions;
    }
  | { readonly ok: false; readonly error: string };

export interface LogFileCandidate {
  readonly path: string;
  readonly name: string;
  readonly mtimeMs: number;
  readonly size: number;
  readonly finished: boolean;
}

interface ArgCursor {
  readonly argv: readonly string[];
  index: number;
}

interface MutableOptions {
  file?: string;
  dir: string;
  backlog: BacklogMode;
  follow: boolean;
  colorFlag: ColorFlag;
}

const RUN_STARTED_PREFIX = "--- Run started: ";
const RUN_STARTED_FULL_RE = /^--- Run started: .+ ---$/u;
const NON_NEGATIVE_INT_RE = /^\d+$/u;

type StrResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: string };

const takeFlagValue = (cursor: ArgCursor, flag: string): StrResult => {
  const next = cursor.argv[cursor.index + 1];
  if (next === undefined)
    return { ok: false, error: `Missing value for ${flag}.` };
  cursor.index += 1;
  return { ok: true, value: next };
};

const applyLinesArg = (
  raw: string,
  state: MutableOptions,
): string | undefined => {
  if (!NON_NEGATIVE_INT_RE.test(raw)) {
    return `Invalid line count "${raw}". Expected a non-negative integer.`;
  }
  state.backlog = { kind: "lines", count: Math.trunc(Number(raw)) };
  return undefined;
};

const BOOL_FLAGS: Readonly<Record<string, (state: MutableOptions) => void>> = {
  "--all": (state) => {
    state.backlog = { kind: "all" };
  },
  "--no-follow": (state) => {
    state.follow = false;
  },
  "--color": (state) => {
    state.colorFlag = "always";
  },
  "--no-color": (state) => {
    state.colorFlag = "never";
  },
};

const applyDirArg = (
  dir: string,
  state: MutableOptions,
): string | undefined => {
  if (dir === "") return "Missing value for --dir.";
  state.dir = dir;
  return undefined;
};

const applyValueFlag = (
  arg: string,
  cursor: ArgCursor,
  state: MutableOptions,
): string | undefined => {
  if (arg === "-n" || arg === "--lines") {
    const val = takeFlagValue(cursor, arg);
    return val.ok ? applyLinesArg(val.value, state) : val.error;
  }
  if (arg.startsWith("--lines=")) return applyLinesArg(arg.slice(8), state);
  if (arg === "--dir") {
    const val = takeFlagValue(cursor, arg);
    return val.ok ? applyDirArg(val.value, state) : val.error;
  }
  if (arg.startsWith("--dir=")) return applyDirArg(arg.slice(6), state);
  return `Unknown option: ${arg}`;
};

const applyFlag = (
  arg: string,
  cursor: ArgCursor,
  state: MutableOptions,
): string | undefined => {
  const boolHandler = BOOL_FLAGS[arg];
  if (boolHandler !== undefined) {
    boolHandler(state);
    return undefined;
  }
  return applyValueFlag(arg, cursor, state);
};

const applyArg = (
  arg: string,
  cursor: ArgCursor,
  state: MutableOptions,
): string | undefined => {
  if (arg.startsWith("-") && arg !== "-") {
    return applyFlag(arg, cursor, state);
  }
  if (state.file !== undefined) {
    return `Unexpected extra file argument: ${arg}`;
  }
  state.file = arg;
  return undefined;
};

export const parseArgs = (argv: readonly string[]): ParseResult => {
  const state: MutableOptions = {
    dir: DEFAULT_LOGS_DIR,
    backlog: { kind: "latest-run" },
    follow: true,
    colorFlag: undefined,
  };
  const cursor: ArgCursor = { argv, index: 0 };

  while (cursor.index < argv.length) {
    const arg = argv[cursor.index];
    if (arg === undefined) break;
    if (arg === "-h" || arg === "--help") return { ok: true, help: true };
    const error = applyArg(arg, cursor, state);
    if (error !== undefined) return { ok: false, error };
    cursor.index += 1;
  }

  return { ok: true, help: false, options: state };
};

const splitLinesPreservingEnd = (
  content: string,
): { readonly lines: string[]; readonly trailingNewline: boolean } => {
  if (content === "") return { lines: [], trailingNewline: false };
  const trailingNewline = content.endsWith("\n");
  const stripped = trailingNewline ? content.slice(0, -1) : content;
  return { lines: stripped.split("\n"), trailingNewline };
};

const joinLines = (
  lines: readonly string[],
  trailingNewline: boolean,
): string =>
  lines.length === 0 ? "" : `${lines.join("\n")}${trailingNewline ? "\n" : ""}`;

const sliceLastLines = (content: string, count: number): string => {
  if (count <= 0) return "";
  const { lines, trailingNewline } = splitLinesPreservingEnd(content);
  return joinLines(lines.slice(-count), trailingNewline);
};

export const sliceBacklog = (
  content: string,
  mode: BacklogMode,
  fallbackLines: number = DEFAULT_FALLBACK_LINES,
): string => {
  if (mode.kind === "all" || content === "") return content;
  if (mode.kind === "lines") return sliceLastLines(content, mode.count);

  const { lines, trailingNewline } = splitLinesPreservingEnd(content);
  let lastStartIndex = -1;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (line !== undefined && line.startsWith(RUN_STARTED_PREFIX)) {
      lastStartIndex = i;
      break;
    }
  }
  if (lastStartIndex >= 0) {
    return joinLines(lines.slice(lastStartIndex), trailingNewline);
  }
  return joinLines(lines.slice(-fallbackLines), trailingNewline);
};

export const isRunTerminalLine = (line: string): boolean => {
  const { kind } = classifyLine(line, { inSummary: false });
  return (
    kind === "complete-success" || kind === "complete-warn" || kind === "error"
  );
};

export const isRunStartedLine = (line: string): boolean =>
  RUN_STARTED_FULL_RE.test(line);

export const isLogContentFinished = (content: string): boolean => {
  const latest = sliceBacklog(
    content,
    { kind: "latest-run" },
    Number.MAX_SAFE_INTEGER,
  );
  const { lines } = splitLinesPreservingEnd(latest);
  return lines.some((line) => isRunTerminalLine(line));
};

const compareByMtimeThenName = (
  a: LogFileCandidate,
  b: LogFileCandidate,
): number =>
  b.mtimeMs === a.mtimeMs
    ? a.name.localeCompare(b.name)
    : b.mtimeMs - a.mtimeMs;

export const pickInitialLog = (
  candidates: readonly LogFileCandidate[],
): LogFileCandidate | undefined => {
  if (candidates.length === 0) return undefined;
  return candidates.toSorted(compareByMtimeThenName)[0];
};

export const pickNextLog = (
  currentPath: string,
  candidates: readonly LogFileCandidate[],
  knownMtimes: ReadonlyMap<string, number>,
): LogFileCandidate | undefined => {
  const eligible = candidates.filter((candidate) => {
    if (candidate.path === currentPath) return false;
    const prevMtime = knownMtimes.get(candidate.path) ?? 0;
    return !candidate.finished || candidate.mtimeMs > prevMtime;
  });
  return pickInitialLog(eligible);
};

export const resolvePinnedLogPath = (
  input: string,
  logsDir: string,
  fileExists: (candidate: string) => boolean,
): string => {
  const candidates = [input, path.join(logsDir, input)];
  if (!input.endsWith(".log")) {
    candidates.push(path.join(logsDir, `${input}.log`));
  }
  for (const candidate of candidates) {
    if (fileExists(candidate)) return path.resolve(candidate);
  }
  const hasPathSep = input.includes("/") || input.includes(path.sep);
  return path.isAbsolute(input) || hasPathSep
    ? path.resolve(input)
    : path.resolve(logsDir, input);
};
