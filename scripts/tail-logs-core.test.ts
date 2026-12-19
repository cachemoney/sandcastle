import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LOGS_DIR,
  isLogContentFinished,
  isRunStartedLine,
  isRunTerminalLine,
  parseArgs,
  pickInitialLog,
  pickNextLog,
  resolvePinnedLogPath,
  sliceBacklog,
} from "./tail-logs-core.ts";
import type { LogFileCandidate } from "./tail-logs-core.ts";
import {
  classifyLine,
  formatLine,
  formatLocalTime,
  resolveColorEnabled,
} from "./tail-logs-format.ts";

const ANSI_CSI = `${String.fromCodePoint(0x1b)}[`;
const hasAnsi = (text: string): boolean => text.includes(ANSI_CSI);

const makeCandidate = (
  overrides: Partial<LogFileCandidate> & {
    readonly name: string;
    readonly mtimeMs: number;
  },
): LogFileCandidate => ({
  path: `/logs/${overrides.name}`,
  size: 100,
  finished: false,
  ...overrides,
});

describe("parseArgs", () => {
  it("returns defaults when no arguments are passed", () => {
    const result = parseArgs([]);
    expect(result).toStrictEqual({
      ok: true,
      help: false,
      options: {
        dir: DEFAULT_LOGS_DIR,
        backlog: { kind: "latest-run" },
        follow: true,
        colorFlag: undefined,
      },
    });
  });

  it("parses positional file and all supported flags", () => {
    const result = parseArgs([
      "--dir",
      "custom/logs",
      "--lines=25",
      "--no-follow",
      "--color",
      "feat-foo.log",
    ]);
    expect(result).toStrictEqual({
      ok: true,
      help: false,
      options: {
        file: "feat-foo.log",
        dir: "custom/logs",
        backlog: { kind: "lines", count: 25 },
        follow: false,
        colorFlag: "always",
      },
    });
  });

  it("supports --all, -n, --dir=, and --no-color", () => {
    expect(parseArgs(["--all", "--no-color"])).toStrictEqual({
      ok: true,
      help: false,
      options: {
        dir: DEFAULT_LOGS_DIR,
        backlog: { kind: "all" },
        follow: true,
        colorFlag: "never",
      },
    });
    expect(parseArgs(["-n", "0", "--dir=/tmp/logs"])).toStrictEqual({
      ok: true,
      help: false,
      options: {
        dir: "/tmp/logs",
        backlog: { kind: "lines", count: 0 },
        follow: true,
        colorFlag: undefined,
      },
    });
  });

  it("returns help for -h and --help", () => {
    expect(parseArgs(["-h"])).toStrictEqual({ ok: true, help: true });
    expect(parseArgs(["--help"])).toStrictEqual({ ok: true, help: true });
  });

  it("rejects invalid flags, missing values, invalid counts, and extra files", () => {
    expect(parseArgs(["--bogus"]).ok).toBe(false);
    expect(parseArgs(["-n"]).ok).toBe(false);
    expect(parseArgs(["-n", "-5"]).ok).toBe(false);
    expect(parseArgs(["--lines", "abc"]).ok).toBe(false);
    expect(parseArgs(["--dir"]).ok).toBe(false);
    expect(parseArgs(["--dir="]).ok).toBe(false);
    expect(parseArgs(["a.log", "b.log"]).ok).toBe(false);
  });
});

describe("resolveColorEnabled", () => {
  it("honors explicit flags over env and TTY", () => {
    expect(
      resolveColorEnabled({
        flag: "always",
        isTTY: false,
        env: { NO_COLOR: "1" },
      }),
    ).toBe(true);
    expect(
      resolveColorEnabled({
        flag: "never",
        isTTY: true,
        env: { FORCE_COLOR: "1" },
      }),
    ).toBe(false);
  });

  it("respects NO_COLOR, FORCE_COLOR, and TTY fallback", () => {
    expect(
      resolveColorEnabled({
        flag: undefined,
        isTTY: true,
        env: { NO_COLOR: "1" },
      }),
    ).toBe(false);
    expect(
      resolveColorEnabled({
        flag: undefined,
        isTTY: false,
        env: { FORCE_COLOR: "1" },
      }),
    ).toBe(true);
    expect(
      resolveColorEnabled({
        flag: undefined,
        isTTY: false,
        env: { FORCE_COLOR: "0" },
      }),
    ).toBe(false);
    expect(resolveColorEnabled({ flag: undefined, isTTY: true, env: {} })).toBe(
      true,
    );
  });
});

describe("classifyLine and formatLine", () => {
  it("formats run-started banner with filename and local time", () => {
    const iso = "2026-12-19T02:28:29.890Z";
    const expectedTime = formatLocalTime(iso);
    const plain = formatLine(
      `--- Run started: ${iso} ---`,
      { inSummary: false },
      { color: false, filename: "main.log" },
    );
    expect(plain.formatted).toBe(
      `\n━━ Run started · main.log · ${expectedTime} ━━`,
    );
    expect(hasAnsi(plain.formatted)).toBe(false);

    const colored = formatLine(
      `--- Run started: ${iso} ---`,
      { inSummary: false },
      { color: true, filename: "main.log" },
    );
    expect(hasAnsi(colored.formatted)).toBe(true);
    expect(colored.formatted).toContain("main.log");
  });

  it("falls back to raw timestamp string when ISO timestamp is invalid", () => {
    expect(formatLocalTime("not-a-date")).toBe("not-a-date");
  });

  it("tracks summary state across header, indented rows, and exit", () => {
    const header = classifyLine("Sandcastle Run", { inSummary: false });
    expect(header.kind).toBe("summary-header");
    expect(header.nextState.inSummary).toBe(true);

    const row = classifyLine("  Agent: claude-code", header.nextState);
    expect(row.kind).toBe("summary-row");
    expect(row.nextState.inSummary).toBe(true);

    const rowFormatted = formatLine("  Agent: claude-code", header.nextState, {
      color: true,
    });
    expect(hasAnsi(rowFormatted.formatted)).toBe(true);

    const next = classifyLine("Iteration 1/3", row.nextState);
    expect(next.kind).toBe("iteration");
    expect(next.nextState.inSummary).toBe(false);

    const indentedOutsideSummary = classifyLine("  Agent: claude-code", {
      inSummary: false,
    });
    expect(indentedOutsideSummary.kind).toBe("prose");
  });

  it("classifies lifecycle, tool calls, outcomes, errors, JSON, and prose", () => {
    const longArg = "x".repeat(260);
    const cases: readonly (readonly [string, string])[] = [
      ["Iteration 2/5", "iteration"],
      ["Agent started", "agent-started"],
      ["Agent stopped", "agent-stopped"],
      ["Setting up sandbox", "lifecycle-start"],
      ["Installing deps...", "lifecycle-start"],
      ["Setting up sandbox done (1.4s)", "lifecycle-done"],
      ["Resuming session", "lifecycle-info"],
      ["Capturing session", "lifecycle-info"],
      [`Bash(${longArg})`, "tool-call"],
      ["Context window: 47k / 200k", "context-window"],
      [
        "Run complete: agent finished after 2 iteration(s).",
        "complete-success",
      ],
      [
        "Run complete: reached 1 iteration(s) without completion signal.",
        "complete-warn",
      ],
      ["Reached max iterations (1).", "warning"],
      ["Failed to resolve prompt: bad args", "error"],
      ["Agent invocation failed: exit code 1", "error"],
      ["Command failed in sandbox (npm test): boom", "error"],
      ["Docker operation failed: daemon down", "error"],
      ['{"type":"assistant","message":"hi"}', "verbose-json"],
      ["I will inspect the file next.", "prose"],
      ["   ", "blank"],
    ];

    for (const [line, expected] of cases) {
      expect(classifyLine(line, { inSummary: false }).kind).toBe(expected);
    }

    const toolPlain = formatLine(
      `Bash(${longArg})`,
      { inSummary: false },
      { color: false },
    );
    expect(toolPlain.formatted).toBe(`⚙ Bash(${longArg})`);
    expect(toolPlain.formatted).toContain(longArg);

    const proseColored = formatLine(
      "Plain readable prose.",
      { inSummary: false },
      { color: true },
    );
    expect(proseColored.formatted).toBe("Plain readable prose.");
    expect(hasAnsi(proseColored.formatted)).toBe(false);
  });
});

describe("sliceBacklog", () => {
  const multiRun = [
    "--- Run started: 2026-12-19T01:00:00.000Z ---",
    "old line",
    "Run complete: agent finished after 1 iteration(s).",
    "",
    "--- Run started: 2026-12-19T02:00:00.000Z ---",
    "Iteration 1/1",
    "Agent started",
    "",
  ].join("\n");

  it("slices from the latest run-started banner by default", () => {
    expect(sliceBacklog(multiRun, { kind: "latest-run" })).toBe(
      [
        "--- Run started: 2026-12-19T02:00:00.000Z ---",
        "Iteration 1/1",
        "Agent started",
        "",
      ].join("\n"),
    );
  });

  it("falls back to the last N lines when no banner exists", () => {
    const content = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join(
      "\n",
    );
    const sliced = sliceBacklog(content, { kind: "latest-run" }, 5);
    expect(sliced).toBe("line 56\nline 57\nline 58\nline 59\nline 60");
  });

  it("supports all and explicit line counts including 0", () => {
    expect(sliceBacklog(multiRun, { kind: "all" })).toBe(multiRun);
    expect(sliceBacklog(multiRun, { kind: "lines", count: 0 })).toBe("");
    expect(sliceBacklog("a\nb\nc\n", { kind: "lines", count: 2 })).toBe(
      "b\nc\n",
    );
  });
});

describe("run-state and log selection", () => {
  it("detects run-started and terminal lines", () => {
    expect(
      isRunStartedLine("--- Run started: 2026-12-19T02:00:00.000Z ---"),
    ).toBe(true);
    expect(isRunStartedLine("not a banner")).toBe(false);
    expect(
      isRunTerminalLine("Run complete: agent finished after 1 iteration(s)."),
    ).toBe(true);
    expect(
      isRunTerminalLine(
        "Run complete: reached 1 iteration(s) without completion signal.",
      ),
    ).toBe(true);
    expect(isRunTerminalLine("Failed to resolve prompt: oops")).toBe(true);
    expect(isRunTerminalLine("Context window: 42k")).toBe(false);
  });

  it("evaluates completion against the latest run section only", () => {
    const finishedWithContext = [
      "--- Run started: 2026-12-19T02:00:00.000Z ---",
      "Run complete: agent finished after 1 iteration(s).",
      "Context window: 47k",
    ].join("\n");
    expect(isLogContentFinished(finishedWithContext)).toBe(true);

    const errored = [
      "--- Run started: 2026-12-19T02:00:00.000Z ---",
      "Agent invocation failed: boom",
    ].join("\n");
    expect(isLogContentFinished(errored)).toBe(true);

    const restartedActive = [
      "--- Run started: 2026-12-19T01:00:00.000Z ---",
      "Run complete: agent finished after 1 iteration(s).",
      "--- Run started: 2026-12-19T02:00:00.000Z ---",
      "Agent started",
    ].join("\n");
    expect(isLogContentFinished(restartedActive)).toBe(false);
  });

  it("picks the newest initial log and avoids ping-ponging to older finished logs", () => {
    const oldFinished = makeCandidate({
      name: "old.log",
      mtimeMs: 100,
      finished: true,
    });
    const currentFinished = makeCandidate({
      name: "current.log",
      mtimeMs: 200,
      finished: true,
    });
    const activeParallel = makeCandidate({
      name: "parallel.log",
      mtimeMs: 150,
      finished: false,
    });

    expect(
      pickInitialLog([oldFinished, currentFinished, activeParallel])?.name,
    ).toBe("current.log");

    const known = new Map([
      [oldFinished.path, 100],
      [currentFinished.path, 200],
    ]);

    expect(
      pickNextLog(currentFinished.path, [oldFinished, currentFinished], known),
    ).toBeUndefined();

    expect(
      pickNextLog(
        currentFinished.path,
        [oldFinished, currentFinished, activeParallel],
        known,
      )?.name,
    ).toBe("parallel.log");

    const fastFreshFinished = makeCandidate({
      name: "old.log",
      mtimeMs: 300,
      finished: true,
    });
    expect(
      pickNextLog(
        currentFinished.path,
        [fastFreshFinished, currentFinished],
        known,
      )?.name,
    ).toBe("old.log");
  });

  it("resolves pinned log paths directly, in logsDir, or with .log suffix", () => {
    const existing = new Set([
      "direct.log",
      path.join("/repo/.sandcastle/logs", "main.log"),
      path.join("/repo/.sandcastle/logs", "feat.log"),
    ]);
    const has = (candidate: string) => existing.has(candidate);

    expect(
      resolvePinnedLogPath("direct.log", "/repo/.sandcastle/logs", has),
    ).toBe(path.resolve("direct.log"));
    expect(
      resolvePinnedLogPath("main.log", "/repo/.sandcastle/logs", has),
    ).toBe(path.resolve("/repo/.sandcastle/logs/main.log"));
    expect(resolvePinnedLogPath("feat", "/repo/.sandcastle/logs", has)).toBe(
      path.resolve("/repo/.sandcastle/logs/feat.log"),
    );
  });
});

describe("tail-logs CLI smoke test", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("prints help and pretty-prints the latest run with --no-follow --no-color", () => {
    const scriptPath = path.resolve(import.meta.dirname, "tail-logs.ts");
    const tsxBin = path.resolve(
      import.meta.dirname,
      "..",
      "node_modules",
      ".bin",
      "tsx",
    );

    const helpOutput = execFileSync(tsxBin, [scriptPath, "--help"], {
      encoding: "utf8",
    });
    expect(helpOutput).toContain("Usage: npm run logs");

    const tempDir = mkdtempSync(path.join(os.tmpdir(), "sandcastle-logs-"));
    tempDirs.push(tempDir);
    const logContent = [
      "--- Run started: 2026-12-19T01:00:00.000Z ---",
      "should be skipped",
      "--- Run started: 2026-12-19T02:00:00.000Z ---",
      "Sandcastle Run",
      "  Agent: claude-code",
      "Iteration 1/1",
      "Agent started",
      "Read(src/index.ts)",
      "Run complete: agent finished after 1 iteration(s).",
      "",
    ].join("\n");
    writeFileSync(path.join(tempDir, "demo.log"), logContent);

    const output = execFileSync(
      tsxBin,
      [scriptPath, "--no-follow", "--no-color", "--dir", tempDir],
      { encoding: "utf8" },
    );
    expect(output).toContain("Tailing demo.log");
    expect(output).not.toContain("should be skipped");
    expect(output).toContain("⚙ Read(src/index.ts)");
    expect(output).toContain("✔ Run complete: agent finished");
    expect(hasAnsi(output)).toBe(false);
  });
});
