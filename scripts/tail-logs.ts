import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import {
  isLogContentFinished,
  isRunStartedLine,
  isRunTerminalLine,
  parseArgs,
  pickInitialLog,
  pickNextLog,
  resolvePinnedLogPath,
  sliceBacklog,
  USAGE_TEXT,
} from "./tail-logs-core.ts";
import type {
  BacklogMode,
  LogFileCandidate,
  TailLogsOptions,
} from "./tail-logs-core.ts";
import {
  formatAttachBanner,
  formatParallelNotice,
  formatSwitchBanner,
  formatWaitingNotice,
  resolveColorEnabled,
} from "./tail-logs-format.ts";
import {
  clearTimer,
  createStreamRenderer,
  readBytes,
  safeStat,
  scanLogsDir,
  watchLogsDir,
  writeStdout,
} from "./tail-logs-stream.ts";
import type { FollowContext } from "./tail-logs-stream.ts";

const POLL_INTERVAL_MS = 250;
const DRAIN_WINDOW_MS = 300;

const recordMtimes = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): void => {
  for (const c of candidates) ctx.knownMtimes.set(c.path, c.mtimeMs);
};

const attachFile = (
  ctx: FollowContext,
  filePath: string,
  backlog: BacklogMode,
): void => {
  const stat = safeStat(filePath);
  if (!stat) return;
  const isSwitch = ctx.currentPath !== undefined;
  clearTimer(ctx.drainTimer);
  ctx.drainTimer = undefined;
  const filename = path.basename(filePath);
  const content = readBytes(filePath, 0, stat.size).toString("utf8");
  Object.assign(ctx, {
    currentPath: filePath,
    offset: stat.size,
    inode: stat.ino,
    decoder: new StringDecoder("utf8"),
    runFinished: isLogContentFinished(content),
  });
  ctx.readyToSwitch = ctx.runFinished;
  ctx.announcedParallel.clear();
  ctx.knownMtimes.set(filePath, stat.mtimeMs);
  ctx.renderer.reset(filename);
  const banner = isSwitch
    ? formatSwitchBanner(filename, ctx.color)
    : formatAttachBanner(filename, ctx.color);
  writeStdout(`${banner}\n`);
  ctx.renderer.push(sliceBacklog(content, backlog));
  ctx.renderer.flush();
};

const trySwitch = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): boolean => {
  if (ctx.currentPath === undefined) return false;
  const next = pickNextLog(ctx.currentPath, candidates, ctx.knownMtimes);
  if (next === undefined) return false;
  attachFile(ctx, next.path, { kind: "latest-run" });
  return true;
};

const announceParallel = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): void => {
  for (const c of candidates) {
    if (c.path === ctx.currentPath) continue;
    const prev = ctx.knownMtimes.get(c.path) ?? 0;
    if (c.mtimeMs > prev && !ctx.announcedParallel.has(c.path)) {
      ctx.announcedParallel.add(c.path);
      writeStdout(`${formatParallelNotice(c.name, ctx.color)}\n`);
    }
  }
};

const scheduleDrain = (ctx: FollowContext): void => {
  clearTimer(ctx.drainTimer);
  ctx.drainTimer = setTimeout(() => {
    ctx.drainTimer = undefined;
    ctx.readyToSwitch = true;
    if (!ctx.isPinned) {
      const candidates = scanLogsDir(ctx.logsDir);
      if (!trySwitch(ctx, candidates)) recordMtimes(ctx, candidates);
    }
  }, DRAIN_WINDOW_MS);
};

const handleStreamLine = (ctx: FollowContext, rawLine: string): void => {
  if (isRunStartedLine(rawLine)) {
    clearTimer(ctx.drainTimer);
    ctx.drainTimer = undefined;
    ctx.runFinished = false;
    ctx.readyToSwitch = false;
    ctx.announcedParallel.clear();
  } else if (isRunTerminalLine(rawLine)) {
    ctx.runFinished = true;
    scheduleDrain(ctx);
  } else if (ctx.runFinished && !ctx.readyToSwitch) {
    scheduleDrain(ctx);
  }
};

const pollCurrentFile = (ctx: FollowContext): void => {
  if (ctx.currentPath === undefined) return;
  const stat = safeStat(ctx.currentPath);
  if (!stat) return;
  if (ctx.inode !== stat.ino || stat.size < ctx.offset) {
    ctx.offset = 0;
    ctx.inode = stat.ino;
    ctx.decoder = new StringDecoder("utf8");
  }
  if (stat.size <= ctx.offset) return;
  const chunk = readBytes(ctx.currentPath, ctx.offset, stat.size);
  ctx.offset = stat.size;
  ctx.knownMtimes.set(ctx.currentPath, stat.mtimeMs);
  ctx.renderer.push(ctx.decoder.write(chunk));
};

const tryAttachInitial = (
  ctx: FollowContext,
  candidates: readonly LogFileCandidate[],
): void => {
  if (ctx.pinnedPath !== undefined) {
    if (existsSync(ctx.pinnedPath)) {
      attachFile(ctx, ctx.pinnedPath, ctx.options.backlog);
    }
    return;
  }
  const initial = pickInitialLog(candidates);
  if (initial !== undefined) {
    attachFile(ctx, initial.path, ctx.options.backlog);
    recordMtimes(ctx, candidates);
  }
};

const pollSession = (ctx: FollowContext): void => {
  if (ctx.stopped) return;
  ctx.watcher ??= watchLogsDir(
    ctx.logsDir,
    () => {
      pollSession(ctx);
    },
    () => {
      ctx.watcher = undefined;
    },
  );
  if (ctx.currentPath === undefined) {
    tryAttachInitial(ctx, ctx.isPinned ? [] : scanLogsDir(ctx.logsDir));
    return;
  }
  pollCurrentFile(ctx);
  if (ctx.isPinned) return;
  const candidates = scanLogsDir(ctx.logsDir);
  if (ctx.readyToSwitch) {
    if (trySwitch(ctx, candidates)) return;
  } else {
    announceParallel(ctx, candidates);
  }
  recordMtimes(ctx, candidates);
};

const createFollowContext = (
  options: TailLogsOptions,
  logsDir: string,
  color: boolean,
): FollowContext => {
  const pinnedPath =
    options.file === undefined
      ? undefined
      : resolvePinnedLogPath(options.file, logsDir, existsSync);
  const ctx: FollowContext = {
    options,
    logsDir,
    color,
    isPinned: options.file !== undefined,
    pinnedPath,
    renderer: createStreamRenderer(color, (line) => {
      handleStreamLine(ctx, line);
    }),
    currentPath: undefined,
    offset: 0,
    inode: undefined,
    decoder: new StringDecoder("utf8"),
    runFinished: false,
    readyToSwitch: false,
    drainTimer: undefined,
    watcher: undefined,
    pollInterval: undefined,
    stopped: false,
    knownMtimes: new Map(),
    announcedParallel: new Set(),
  };
  return ctx;
};

const startFollow = (
  options: TailLogsOptions,
  logsDir: string,
  color: boolean,
): void => {
  const ctx = createFollowContext(options, logsDir, color);
  const shutdown = (): void => {
    if (ctx.stopped) return;
    ctx.stopped = true;
    clearTimer(ctx.drainTimer);
    if (ctx.pollInterval !== undefined) clearInterval(ctx.pollInterval);
    ctx.watcher?.close();
    ctx.renderer.flush();
    process.exitCode = 0;
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  tryAttachInitial(ctx, ctx.isPinned ? [] : scanLogsDir(logsDir));
  if (ctx.currentPath === undefined) {
    writeStdout(`${formatWaitingNotice(ctx.pinnedPath ?? logsDir, color)}\n`);
  }
  pollSession(ctx);
  ctx.pollInterval = setInterval(() => {
    pollSession(ctx);
  }, POLL_INTERVAL_MS);
};

const runNoFollow = (
  options: TailLogsOptions,
  logsDir: string,
  color: boolean,
): number => {
  const target =
    options.file === undefined
      ? pickInitialLog(scanLogsDir(logsDir))?.path
      : resolvePinnedLogPath(options.file, logsDir, existsSync);
  if (target === undefined || !existsSync(target)) {
    const msg =
      target === undefined
        ? `No run logs found in ${logsDir}.`
        : `Run log not found: ${target}`;
    process.stderr.write(`${msg}\n`);
    return 1;
  }
  const filename = path.basename(target);
  const renderer = createStreamRenderer(color);
  renderer.reset(filename);
  writeStdout(`${formatAttachBanner(filename, color)}\n`);
  renderer.push(sliceBacklog(readFileSync(target, "utf8"), options.backlog));
  renderer.flush();
  return 0;
};

export const runCli = (argv: readonly string[]): void => {
  const parsed = parseArgs(argv);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.error}\n\n${USAGE_TEXT}`);
    process.exitCode = 1;
    return;
  }
  if (parsed.help) {
    writeStdout(USAGE_TEXT);
    return;
  }
  const { options } = parsed;
  const logsDir = path.resolve(options.dir);
  const color = resolveColorEnabled({
    flag: options.colorFlag,
    isTTY: process.stdout.isTTY === true,
    env: process.env,
  });
  if (options.follow) startFollow(options, logsDir, color);
  else process.exitCode = runNoFollow(options, logsDir, color);
};

if (process.argv[1] === import.meta.filename) runCli(process.argv.slice(2));
