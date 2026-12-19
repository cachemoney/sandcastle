import { spawn } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CLI_BIN, runCli } from "./helpers/runCli.js";

const ANSI_CSI = `${String.fromCodePoint(0x1b)}[`;
const SHOW_CURSOR = "\u001B[?25h";
const hasAnsi = (text: string): boolean =>
  text.replaceAll(SHOW_CURSOR, "").includes(ANSI_CSI);

const formatExpectedLocalTime = (iso: string): string => {
  const date = new Date(iso);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const waitFor = async (
  predicate: () => boolean,
  timeoutMs: number,
  description: string,
): Promise<void> =>
  new Promise((resolve, reject) => {
    if (predicate()) {
      resolve();
      return;
    }
    const deadline = Date.now() + timeoutMs;
    const timer = setInterval(() => {
      if (predicate()) {
        clearInterval(timer);
        resolve();
      } else if (Date.now() >= deadline) {
        clearInterval(timer);
        reject(new Error(`Timed out waiting for: ${description}`));
      }
    }, 25);
  });

describe("sandcastle logs", () => {
  const tempDirs: string[] = [];

  const makeTempDir = (): string => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "e2e-cli-logs-"));
    tempDirs.push(dir);
    return dir;
  };

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("documents file arg and all flags in --help", async () => {
    const root = makeTempDir();
    const result = await runCli(["logs", "--help"], { cwd: root });
    expect(result.exitCode).toBe(0);
    for (const token of [
      "file",
      "--all",
      "--lines",
      "-n",
      "--dir",
      "--no-follow",
      "--color",
      "--no-color",
    ]) {
      expect(result.stdout).toContain(token);
    }
  });

  it("rejects invalid lines, empty dir, and conflicting color flags", async () => {
    const root = makeTempDir();
    const negative = await runCli(["logs", "--lines", "-5", "--no-follow"], {
      cwd: root,
    });
    expect(negative.exitCode).not.toBe(0);

    const nonInt = await runCli(["logs", "--lines", "abc", "--no-follow"], {
      cwd: root,
    });
    expect(nonInt.exitCode).not.toBe(0);

    const emptyDir = await runCli(["logs", "--dir", "", "--no-follow"], {
      cwd: root,
    });
    expect(emptyDir.exitCode).not.toBe(0);

    const conflictColor = await runCli(
      ["logs", "--color", "--no-color", "--no-follow"],
      { cwd: root },
    );
    expect(conflictColor.exitCode).not.toBe(0);
  }, 30_000);

  it("returns exit code 1 when logs directory is empty or pinned file is missing", async () => {
    const root = makeTempDir();
    const emptyLogs = path.join(root, "empty-logs");
    mkdirSync(emptyLogs);

    const emptyRes = await runCli(["logs", "--dir", emptyLogs, "--no-follow"], {
      cwd: root,
    });
    expect(emptyRes.exitCode).toBe(1);
    expect(emptyRes.stderr).toContain("No run logs found");

    const missingRes = await runCli(
      ["logs", "--dir", emptyLogs, "--no-follow", "missing.log"],
      { cwd: root },
    );
    expect(missingRes.exitCode).toBe(1);
    expect(missingRes.stderr).toContain("Run log not found");
  });

  it("slices backlog from latest run by default, falls back to 50 lines, and supports --all and -n", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, ".sandcastle", "logs");
    mkdirSync(logsDir, { recursive: true });

    const multiRun = [
      "--- Run started: 2026-12-19T01:00:00.000Z ---",
      "should be skipped",
      "Run complete: agent finished after 1 iteration(s).",
      "",
      "--- Run started: 2026-12-19T02:00:00.000Z ---",
      "Iteration 1/1",
      "Agent started",
      "line-a",
      "line-b",
      "",
    ].join("\n");
    writeFileSync(path.join(logsDir, "multi.log"), multiRun);

    const defaultRes = await runCli(["logs", "--no-follow", "--no-color"], {
      cwd: root,
    });
    expect(defaultRes.exitCode).toBe(0);
    expect(defaultRes.stdout).toContain("── Tailing multi.log ──");
    expect(defaultRes.stdout).not.toContain("should be skipped");
    expect(defaultRes.stdout).toContain("── Iteration 1/1 ──");

    const allRes = await runCli(
      ["logs", "--all", "--no-follow", "--no-color"],
      { cwd: root },
    );
    expect(allRes.exitCode).toBe(0);
    expect(allRes.stdout).toContain("should be skipped");

    const linesRes = await runCli(
      ["logs", "-n", "2", "--no-follow", "--no-color"],
      { cwd: root },
    );
    expect(linesRes.exitCode).toBe(0);
    expect(linesRes.stdout).toContain("line-a");
    expect(linesRes.stdout).toContain("line-b");
    expect(linesRes.stdout).not.toContain("Agent started");

    const zeroRes = await runCli(
      ["logs", "--lines=0", "--no-follow", "--no-color"],
      { cwd: root },
    );
    expect(zeroRes.exitCode).toBe(0);
    expect(zeroRes.stdout).toContain("── Tailing multi.log ──");
    expect(zeroRes.stdout).not.toContain("line-b");

    const noBanner = Array.from(
      { length: 60 },
      (_, i) => `entry-${i + 1}`,
    ).join("\n");
    writeFileSync(path.join(logsDir, "nobanner.log"), `${noBanner}\n`);
    const fallbackRes = await runCli(
      ["logs", "--no-follow", "--no-color", "nobanner"],
      { cwd: root },
    );
    expect(fallbackRes.exitCode).toBe(0);
    expect(fallbackRes.stdout).not.toContain("entry-10\n");
    expect(fallbackRes.stdout).toContain("entry-11");
    expect(fallbackRes.stdout).toContain("entry-60");
  }, 30_000);

  it("classifies and formats run headers, summary state, lifecycle, tool calls, outcomes, errors, JSON, and prose", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, "logs");
    mkdirSync(logsDir, { recursive: true });
    const iso = "2026-12-19T02:28:29.890Z";
    const expectedTime = formatExpectedLocalTime(iso);
    const longArg = "x".repeat(260);

    const content = [
      `--- Run started: ${iso} ---`,
      "Sandcastle Run",
      "  Agent: claude-code",
      "Iteration 2/5",
      "  Indented outside summary",
      "Setting up sandbox",
      "Installing deps...",
      "Setting up sandbox done (1.4s)",
      "Resuming session",
      "Session captured: /tmp/ses_123.json",
      "Agent started",
      `Bash(${longArg})`,
      "Context window: 47k / 200k",
      '{"type":"assistant","message":"hi"}',
      "Plain readable prose.",
      "Reached max iterations (1).",
      "Agent invocation failed: exit code 1",
      "Run complete: reached 1 iteration(s) without completion signal.",
      "Run complete: agent finished after 2 iteration(s).",
      "Agent stopped",
      "--- Run started: not-a-date ---",
      "",
    ].join("\n");
    writeFileSync(path.join(logsDir, "format.log"), content);

    const plain = await runCli(
      ["logs", "--dir", logsDir, "--all", "--no-follow", "--no-color"],
      { cwd: root },
    );
    expect(plain.exitCode).toBe(0);
    expect(hasAnsi(plain.stdout)).toBe(false);
    expect(plain.stdout).toContain(
      `━━ Run started · format.log · ${expectedTime} ━━`,
    );
    expect(plain.stdout).toContain(
      "━━ Run started · format.log · not-a-date ━━",
    );
    expect(plain.stdout).toContain("▸ Sandcastle Run");
    expect(plain.stdout).toContain("  Agent: claude-code");
    expect(plain.stdout).toContain("── Iteration 2/5 ──");
    expect(plain.stdout).toContain("  Indented outside summary");
    expect(plain.stdout).toContain("· Setting up sandbox");
    expect(plain.stdout).toContain("· Installing deps...");
    expect(plain.stdout).toContain("✓ Setting up sandbox done (1.4s)");
    expect(plain.stdout).toContain("· Resuming session");
    expect(plain.stdout).toContain("· Session captured: /tmp/ses_123.json");
    expect(plain.stdout).toContain("● Agent started");
    expect(plain.stdout).toContain(`⚙ Bash(${longArg})`);
    expect(plain.stdout).toContain("◈ Context window: 47k / 200k");
    expect(plain.stdout).toContain("Plain readable prose.");
    expect(plain.stdout).toContain("⚠ Reached max iterations (1).");
    expect(plain.stdout).toContain("✖ Agent invocation failed: exit code 1");
    expect(plain.stdout).toContain(
      "⚠ Run complete: reached 1 iteration(s) without completion signal.",
    );
    expect(plain.stdout).toContain(
      "✔ Run complete: agent finished after 2 iteration(s).",
    );
    expect(plain.stdout).toContain("○ Agent stopped");

    const colored = await runCli(
      ["logs", "--dir", logsDir, "--all", "--no-follow", "--color"],
      { cwd: root, env: { NO_COLOR: "1" } },
    );
    expect(colored.exitCode).toBe(0);
    expect(hasAnsi(colored.stdout)).toBe(true);
    expect(colored.stdout).toContain("Plain readable prose.");
    expect(colored.stdout).not.toContain(`${ANSI_CSI}0mPlain readable prose.`);
  });

  it("respects NO_COLOR, FORCE_COLOR, and explicit color flags", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, "logs");
    mkdirSync(logsDir, { recursive: true });
    writeFileSync(
      path.join(logsDir, "color.log"),
      "--- Run started: 2026-12-19T02:00:00.000Z ---\nAgent started\n",
    );

    const noColorEnv = await runCli(["logs", "--dir", logsDir, "--no-follow"], {
      cwd: root,
      env: { NO_COLOR: "1", FORCE_COLOR: "1" },
    });
    expect(hasAnsi(noColorEnv.stdout)).toBe(false);

    const forceColorEnv = await runCli(
      ["logs", "--dir", logsDir, "--no-follow"],
      { cwd: root, env: { NO_COLOR: "", FORCE_COLOR: "1" } },
    );
    // Any presence of NO_COLOR disables color unless --color is passed.
    expect(hasAnsi(forceColorEnv.stdout)).toBe(false);

    const forceOnly = await runCli(["logs", "--dir", logsDir, "--no-follow"], {
      cwd: root,
      env: { FORCE_COLOR: "1" },
    });
    expect(hasAnsi(forceOnly.stdout)).toBe(true);

    const forceZero = await runCli(["logs", "--dir", logsDir, "--no-follow"], {
      cwd: root,
      env: { FORCE_COLOR: "0" },
    });
    expect(hasAnsi(forceZero.stdout)).toBe(false);

    const overrideNoColor = await runCli(
      ["logs", "--dir", logsDir, "--no-follow", "--no-color"],
      { cwd: root, env: { FORCE_COLOR: "1" } },
    );
    expect(hasAnsi(overrideNoColor.stdout)).toBe(false);
  }, 30_000);

  it("selects the newest log and resolves pinned paths directly, in logsDir, or without .log suffix", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, "logs");
    mkdirSync(logsDir, { recursive: true });

    const olderPath = path.join(logsDir, "older.log");
    const newerPath = path.join(logsDir, "newer.log");
    const directPath = path.join(root, "direct.log");
    writeFileSync(olderPath, "older-content\n");
    writeFileSync(newerPath, "newer-content\n");
    writeFileSync(directPath, "direct-content\n");
    utimesSync(
      olderPath,
      new Date(1_700_000_000_000),
      new Date(1_700_000_000_000),
    );
    utimesSync(
      newerPath,
      new Date(1_700_000_100_000),
      new Date(1_700_000_100_000),
    );

    const newest = await runCli(
      ["logs", "--dir", logsDir, "--no-follow", "--no-color"],
      { cwd: root },
    );
    expect(newest.stdout).toContain("Tailing newer.log");

    const byName = await runCli(
      ["logs", "--dir", logsDir, "--no-follow", "--no-color", "older.log"],
      { cwd: root },
    );
    expect(byName.stdout).toContain("older-content");

    const byStem = await runCli(
      ["logs", "--dir", logsDir, "--no-follow", "--no-color", "older"],
      { cwd: root },
    );
    expect(byStem.stdout).toContain("older-content");

    const byDirect = await runCli(
      ["logs", "--dir", logsDir, "--no-follow", "--no-color", "direct.log"],
      { cwd: root },
    );
    expect(byDirect.stdout).toContain("direct-content");
  }, 30_000);

  it("follows new logs, detects parallel runs, switches on finish without ping-ponging, and exits cleanly on SIGINT", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, "logs");

    const child = spawn(
      process.execPath,
      [CLI_BIN, "logs", "--dir", logsDir, "--no-color"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });

    const exited = new Promise<{ code: number | null; signal: string | null }>(
      (resolve) => {
        child.on("close", (code, signal) => {
          resolve({ code, signal });
        });
      },
    );

    try {
      await waitFor(
        () => stdout.includes("Waiting for run logs in"),
        5000,
        "waiting notice",
      );

      mkdirSync(logsDir, { recursive: true });
      const oldDone = path.join(logsDir, "old.log");
      writeFileSync(
        oldDone,
        "--- Run started: 2026-12-19T00:00:00.000Z ---\nRun complete: agent finished after 1 iteration(s).\n",
      );
      utimesSync(
        oldDone,
        new Date(1_700_000_000_000),
        new Date(1_700_000_000_000),
      );

      const firstLog = path.join(logsDir, "first.log");
      writeFileSync(
        firstLog,
        "--- Run started: 2026-12-19T01:00:00.000Z ---\nAgent started\n",
      );

      await waitFor(
        () => stdout.includes("Tailing first.log"),
        5000,
        "attach first.log",
      );

      // Partial prose flush (no trailing newline)
      appendFileSync(firstLog, "streaming partial");
      await waitFor(
        () => stdout.includes("streaming partial"),
        5000,
        "partial prose flush",
      );
      appendFileSync(firstLog, " line done\n");
      await waitFor(
        () => stdout.includes("line done"),
        5000,
        "partial line completion",
      );

      // Parallel log notice while first.log is active
      const secondLog = path.join(logsDir, "second.log");
      writeFileSync(
        secondLog,
        "--- Run started: 2026-12-19T01:05:00.000Z ---\nAgent started\nsecond-body\n",
      );
      await waitFor(
        () => stdout.includes("[parallel run detected: second.log]"),
        5000,
        "parallel notice",
      );

      // Finish first.log -> switches to second.log (not old.log)
      appendFileSync(
        firstLog,
        "Run complete: agent finished after 1 iteration(s).\n",
      );
      await waitFor(
        () => stdout.includes("Switching to second.log"),
        5000,
        "switch to second.log",
      );
      await waitFor(
        () => stdout.includes("second-body"),
        5000,
        "second.log body",
      );
      expect(stdout).not.toContain("Switching to old.log");
    } finally {
      child.kill("SIGINT");
    }

    const result = await exited;
    expect(stderr).toBe("");
    expect([0, null]).toContain(result.code);
    expect([null, "SIGINT"]).toContain(result.signal);
  }, 20_000);

  it("exits cleanly without an EPIPE stack trace when stdout closes early", async () => {
    const root = makeTempDir();
    const logsDir = path.join(root, "logs");
    mkdirSync(logsDir, { recursive: true });
    const bigLines = Array.from(
      { length: 20_000 },
      (_, i) => `prose output line number ${i} ${"z".repeat(80)}`,
    ).join("\n");
    writeFileSync(path.join(logsDir, "big.log"), `${bigLines}\n`);

    const child = spawn(
      process.execPath,
      [CLI_BIN, "logs", "--dir", logsDir, "--all", "--no-follow", "--no-color"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );

    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.stdout.once("data", () => {
      child.stdout.destroy();
    });

    const exitCode = await new Promise<number | null>((resolve) => {
      child.on("close", (code) => {
        resolve(code);
      });
    });

    expect(stderr).not.toContain("EPIPE");
    expect(stderr).not.toContain("Unhandled");
    expect(exitCode).toBe(0);
  });
});
