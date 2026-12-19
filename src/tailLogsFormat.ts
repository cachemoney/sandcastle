import { styleText } from "node:util";
import { DateTime, Either, Option, Schema } from "effect";

export type ColorFlag = "always" | "never" | undefined;

export type LineKind =
  | "run-started"
  | "summary-header"
  | "summary-row"
  | "iteration"
  | "agent-started"
  | "agent-stopped"
  | "lifecycle-start"
  | "lifecycle-done"
  | "lifecycle-info"
  | "tool-call"
  | "context-window"
  | "complete-success"
  | "complete-warn"
  | "warning"
  | "error"
  | "verbose-json"
  | "prose"
  | "blank";

export interface FormatState {
  readonly inSummary: boolean;
}

export interface FormatOptions {
  readonly color: boolean;
  readonly filename?: string;
}

export interface ClassifiedLine {
  readonly kind: LineKind;
  readonly nextState: FormatState;
}

export interface FormattedLine {
  readonly formatted: string;
  readonly nextState: FormatState;
}

type TextStyle = Parameters<typeof styleText>[0];

const RUN_STARTED_RE = /^--- Run started: (?<timestamp>.+) ---$/u;
const SUMMARY_HEADER_RE =
  /^(?:Sandcastle Run|Interactive Session|Session Complete)$/u;
const SUMMARY_ROW_RE = /^ {2}(?<key>[^:]+): (?<value>.*)$/u;
const ITERATION_RE = /^Iteration \d+\/\d+$/u;
const COMPLETE_SUCCESS_RE = /^Run complete: agent finished\b/u;
const COMPLETE_WARN_RE = /^Run complete: reached\b/u;
const WARNING_RE = /^(?:Reached max iterations\b|⚠|Warning:)/u;
const WARNING_TEXT_RE = /\b(?:completion timeout|hanging process)\b/iu;
const ERROR_RE =
  /^(?:Failed to resolve prompt:|Agent invocation failed:|Command failed (?:in sandbox|on host)\b|File copy failed:|Docker operation failed:|Podman operation failed:|Git sync failed:|Git worktree operation failed:|Error:)/u;
const ERROR_TEXT_RE = /\b(?:idle timeout|timed out after)\b/iu;
const CONTEXT_WINDOW_RE = /^Context window: /u;
const LIFECYCLE_DONE_RE = /^.+ done \(\d+\.\ds\)$/u;
const LIFECYCLE_START_RE =
  /^(?:Setting up sandbox|Collecting commits|Creating worktree|Copying files to worktree|Starting sandbox|Sync in|Sync out)$/u;
const ELLIPSIS_STEP_RE = /^.+?\.\.\.$/u;
const LIFECYCLE_INFO_RE =
  /^(?:Resuming session|Capturing session|Session captured: .+)$/u;
const TOOL_CALL_RE =
  /^(?<tool>[A-Za-z][A-Za-z0-9_.:/-]{1,63})\((?<args>.*)\)$/u;

const DEFAULT_STATE: FormatState = { inSummary: false };
const SUMMARY_STATE: FormatState = { inSummary: true };

const decodeJsonObject = Schema.decodeUnknownEither(
  Schema.parseJson(
    Schema.Record({ key: Schema.String, value: Schema.Unknown }),
  ),
);

const paint = (style: TextStyle, text: string, color: boolean): string =>
  color ? styleText(style, text, { validateStream: false }) : text;

const pad2 = (value: number): string => String(value).padStart(2, "0");

export const resolveColorEnabled = (opts: {
  readonly flag: ColorFlag;
  readonly isTTY: boolean;
  readonly noColor: boolean;
  readonly forceColor: string | undefined;
}): boolean => {
  if (opts.flag === "always") return true;
  if (opts.flag === "never") return false;
  if (opts.noColor) return false;
  if (
    opts.forceColor !== undefined &&
    opts.forceColor !== "" &&
    opts.forceColor !== "0"
  ) {
    return true;
  }
  return opts.isTTY;
};

export const formatLocalTime = (iso: string): string =>
  Option.match(DateTime.make(iso), {
    onNone: () => iso,
    onSome: (utc) => {
      const p = DateTime.toParts(
        DateTime.setZone(utc, DateTime.zoneMakeLocal()),
      );
      return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hours)}:${pad2(p.minutes)}:${pad2(p.seconds)}`;
    },
  });

const isVerboseJson = (line: string): boolean =>
  line.startsWith("{") &&
  line.endsWith("}") &&
  Either.isRight(decodeJsonObject(line));

const SIMPLE_MATCHERS: readonly (readonly [RegExp, LineKind])[] = [
  [ITERATION_RE, "iteration"],
  [COMPLETE_SUCCESS_RE, "complete-success"],
  [COMPLETE_WARN_RE, "complete-warn"],
  [WARNING_RE, "warning"],
  [WARNING_TEXT_RE, "warning"],
  [ERROR_RE, "error"],
  [ERROR_TEXT_RE, "error"],
  [CONTEXT_WINDOW_RE, "context-window"],
  [LIFECYCLE_DONE_RE, "lifecycle-done"],
  [LIFECYCLE_START_RE, "lifecycle-start"],
  [ELLIPSIS_STEP_RE, "lifecycle-start"],
  [LIFECYCLE_INFO_RE, "lifecycle-info"],
  [TOOL_CALL_RE, "tool-call"],
];

const classifyBodyLine = (line: string): LineKind => {
  if (line === "Agent started") return "agent-started";
  if (line === "Agent stopped") return "agent-stopped";
  for (const [pattern, kind] of SIMPLE_MATCHERS) {
    if (pattern.test(line)) return kind;
  }
  return isVerboseJson(line) ? "verbose-json" : "prose";
};

export const classifyLine = (
  line: string,
  state: FormatState,
): ClassifiedLine => {
  if (line.trim() === "") return { kind: "blank", nextState: DEFAULT_STATE };
  if (RUN_STARTED_RE.test(line)) {
    return { kind: "run-started", nextState: DEFAULT_STATE };
  }
  if (SUMMARY_HEADER_RE.test(line)) {
    return { kind: "summary-header", nextState: SUMMARY_STATE };
  }
  if (state.inSummary && SUMMARY_ROW_RE.test(line)) {
    return { kind: "summary-row", nextState: SUMMARY_STATE };
  }
  return { kind: classifyBodyLine(line), nextState: DEFAULT_STATE };
};

const formatRunStarted = (line: string, opts: FormatOptions): string => {
  const match = RUN_STARTED_RE.exec(line);
  const rawTime = match?.groups?.["timestamp"] ?? line;
  const localTime = formatLocalTime(rawTime);
  const namePart = opts.filename === undefined ? "" : ` · ${opts.filename}`;
  return `\n${paint(["bold", "cyan"], `━━ Run started${namePart} · ${localTime} ━━`, opts.color)}`;
};

const formatSummaryRow = (line: string, color: boolean): string => {
  const match = SUMMARY_ROW_RE.exec(line);
  if (!match) return line;
  const key = match.groups?.["key"] ?? "";
  const value = match.groups?.["value"] ?? "";
  return `  ${paint("bold", key, color)}: ${paint("cyan", value, color)}`;
};

const formatToolCall = (line: string, color: boolean): string => {
  const match = TOOL_CALL_RE.exec(line);
  if (!match) return line;
  const toolName = match.groups?.["tool"] ?? "";
  const args = match.groups?.["args"] ?? "";
  return `${paint(["bold", "yellow"], `⚙ ${toolName}`, color)}${paint("dim", `(${args})`, color)}`;
};

const LINE_RENDERERS: Readonly<
  Record<LineKind, (line: string, opts: FormatOptions) => string>
> = {
  "run-started": (line, opts) => formatRunStarted(line, opts),
  "summary-header": (line, { color }) => paint("bold", `▸ ${line}`, color),
  "summary-row": (line, { color }) => formatSummaryRow(line, color),
  iteration: (line, { color }) =>
    `\n${paint(["bold", "magenta"], `── ${line} ──`, color)}`,
  "agent-started": (_line, { color }) =>
    paint("green", "● Agent started", color),
  "agent-stopped": (_line, { color }) => paint("dim", "○ Agent stopped", color),
  "lifecycle-start": (line, { color }) => paint("dim", `· ${line}`, color),
  "lifecycle-info": (line, { color }) => paint("dim", `· ${line}`, color),
  "lifecycle-done": (line, { color }) => paint("dim", `✓ ${line}`, color),
  "tool-call": (line, { color }) => formatToolCall(line, color),
  "context-window": (line, { color }) =>
    paint(["dim", "cyan"], `◈ ${line}`, color),
  "complete-success": (line, { color }) =>
    paint(["bold", "green"], `✔ ${line}`, color),
  "complete-warn": (line, { color }) =>
    paint(["bold", "yellow"], `⚠ ${line}`, color),
  warning: (line, { color }) => paint("yellow", `⚠ ${line}`, color),
  error: (line, { color }) => paint(["bold", "red"], `✖ ${line}`, color),
  "verbose-json": (line, { color }) => paint("dim", line, color),
  prose: (line) => line,
  blank: () => "",
};

const renderByKind = (
  kind: LineKind,
  line: string,
  opts: FormatOptions,
): string => LINE_RENDERERS[kind](line, opts);

export const formatLine = (
  line: string,
  state: FormatState,
  opts: FormatOptions,
): FormattedLine => {
  const { kind, nextState } = classifyLine(line, state);
  return { formatted: renderByKind(kind, line, opts), nextState };
};

export const formatAttachBanner = (filename: string, color: boolean): string =>
  paint("dim", `── Tailing ${filename} ──`, color);

export const formatSwitchBanner = (filename: string, color: boolean): string =>
  `\n${paint(["bold", "cyan"], `⇄ Switching to ${filename}`, color)}`;

export const formatParallelNotice = (
  filename: string,
  color: boolean,
): string => paint("dim", `[parallel run detected: ${filename}]`, color);

export const formatWaitingNotice = (dir: string, color: boolean): string =>
  paint("dim", `Waiting for run logs in ${dir}...`, color);
