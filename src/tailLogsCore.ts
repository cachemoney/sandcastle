import path from "node:path";
import { Effect } from "effect";
import { classifyLine } from "./tailLogsFormat.js";
import type { ColorFlag } from "./tailLogsFormat.js";

export const DEFAULT_LOGS_DIR = ".sandcastle/logs";
export const DEFAULT_FALLBACK_LINES = 50;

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

export interface LogFileCandidate {
  readonly path: string;
  readonly name: string;
  readonly mtimeMs: number;
  readonly size: number;
  readonly finished: boolean;
}

const RUN_STARTED_PREFIX = "--- Run started: ";
const RUN_STARTED_FULL_RE = /^--- Run started: .+ ---$/u;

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
  let [best] = candidates;
  if (best === undefined) return undefined;
  for (const candidate of candidates.slice(1)) {
    if (compareByMtimeThenName(candidate, best) < 0) {
      best = candidate;
    }
  }
  return best;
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
  fileExists: (candidate: string) => Effect.Effect<boolean>,
): Effect.Effect<string> =>
  Effect.gen(function* () {
    const candidates = [input, path.join(logsDir, input)];
    if (!input.endsWith(".log")) {
      candidates.push(path.join(logsDir, `${input}.log`));
    }
    for (const candidate of candidates) {
      if (yield* fileExists(candidate)) return path.resolve(candidate);
    }
    const hasPathSep = input.includes("/") || input.includes(path.sep);
    return path.isAbsolute(input) || hasPathSep
      ? path.resolve(input)
      : path.resolve(logsDir, input);
  });
