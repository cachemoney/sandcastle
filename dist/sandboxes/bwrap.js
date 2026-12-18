import { createRequire } from 'node:module';
import { registerBwrapShutdown } from '../chunk-ODWDQJXH.js';
import { bwrapMounts, assertBwrapUsable, SANDBOX_HOME, removePrivateDirs, makePrivateDirs, sandboxArgs } from '../chunk-Y6ADFO5H.js';
import { sandboxCopies, watchedCommand, killSandboxProcess, INFO_FD, collectOutput, procStatFile, isGone, nextPollMs, parseChildPid, startTimeOf } from '../chunk-EMPATRXF.js';
import { markNativeSandboxProvider, NodeFileSystem_exports } from '../chunk-KGV5RSZN.js';
import '../chunk-SDHB53HT.js';
import '../chunk-Z26UMIFH.js';
import '../chunk-EXYXBRCX.js';
import '../chunk-ZCTHPWMG.js';
import { Effect_exports } from '../chunk-ZFRZMFKI.js';
import { abortable } from '../chunk-OFI4RFBL.js';
import { createBindMountSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS } from '../chunk-6NQPCXSG.js';
import { spawn } from 'child_process';
import { once } from 'events';
import { readFile } from 'fs/promises';
import { setTimeout } from 'timers/promises';

createRequire(import.meta.url);
var readStat = async (pid) => pid === void 0 ? void 0 : readFile(procStatFile(pid), "utf8").catch(() => void 0);
var kill = async (sandbox) => {
  killSandboxProcess(sandbox, await readStat(sandbox.sandboxPid));
};
var trackSandboxProcess = (proc) => {
  const info = proc.stdio[INFO_FD];
  const tracked = {
    proc,
    sandboxPid: void 0,
    sandboxStart: void 0,
    reported: Promise.resolve()
  };
  if (info !== null && info !== void 0) {
    let text = "";
    info.on("data", (chunk) => {
      text += chunk.toString();
    });
    const record = async () => {
      await once(info, "close").catch(() => void 0);
      const pid = parseChildPid(text);
      tracked.sandboxPid = pid;
      tracked.sandboxStart = startTimeOf(await readStat(pid));
    };
    tracked.reported = record();
  }
  return tracked;
};
var GONE_WAIT_MS = 5e3;
var waitUntilGone = async (sandbox) => {
  await sandbox.reported;
  const deadline = performance.now() + GONE_WAIT_MS;
  const poll = async (wait) => {
    if (isGone(sandbox, await readStat(sandbox.sandboxPid))) {
      return true;
    }
    if (performance.now() >= deadline) {
      return false;
    }
    const next = nextPollMs(wait);
    await setTimeout(next);
    return poll(next);
  };
  return poll(void 0);
};
var killAndWait = async (live) => {
  const running = [...live];
  const exits = running.filter(({ proc }) => proc.exitCode === null && proc.signalCode === null).map(async ({ proc }) => once(proc, "close"));
  await Promise.all(running.map(async ({ reported }) => reported));
  await Promise.all(running.map(async (sandbox) => kill(sandbox)));
  await Promise.allSettled(exits);
  const gone = await Promise.all(
    running.map(async (sandbox) => waitUntilGone(sandbox))
  );
  return gone.every(Boolean);
};
var startInBwrap = (args, opts, sandbox) => {
  const { live, maxTailChars } = sandbox;
  const proc = spawn("bwrap", ["--info-fd", String(INFO_FD), ...args], {
    // fd 3 is INFO_FD; fd 4 is the watcher's WATCH_FD, which is never
    // written and ends only when this process does.
    stdio: ["pipe", "pipe", "pipe", "pipe", "pipe"]
  });
  const tracked = trackSandboxProcess(proc);
  live.add(tracked);
  const output = collectOutput(proc, opts?.onLine, maxTailChars);
  proc.stdin.on("error", () => void 0);
  proc.stdin.end(opts?.stdin ?? "");
  const wait = async () => {
    try {
      await once(proc, "close");
      return { ...output(), exitCode: proc.exitCode ?? 1 };
    } finally {
      if (await waitUntilGone(tracked)) {
        live.delete(tracked);
      }
    }
  };
  return {
    result: wait(),
    kill: async () => {
      await tracked.reported;
      await kill(tracked);
    }
  };
};
var runInBwrap = async (args, opts, sandbox) => abortable(opts?.signal, () => startInBwrap(args, opts, sandbox));

// src/sandboxes/bwrap.ts
var runOnHost = async (effect) => effect.pipe(Effect_exports.provide(NodeFileSystem_exports.layer), Effect_exports.runPromise);
var prepare = async (options, userMounts) => Effect_exports.gen(function* () {
  const dirs = yield* makePrivateDirs;
  const baseArgs = yield* sandboxArgs(options, dirs, userMounts);
  return { dirs, baseArgs };
}).pipe(runOnHost);
var createHandle = async (options, config) => {
  const { maxTailChars, userMounts } = config;
  const { dirs, baseArgs } = await prepare(options, userMounts);
  const live = /* @__PURE__ */ new Set();
  const unregisterShutdown = registerBwrapShutdown(live, dirs.root);
  let closed = false;
  const exec = async (command, opts) => {
    if (opts?.sudo === true) {
      throw new Error(
        "bwrap() has no root: exec with sudo: true isn't supported in a native sandbox. Use docker() for setup that needs root."
      );
    }
    if (closed) {
      throw new Error("bwrap() sandbox is closed");
    }
    const cwd = opts?.cwd ?? options.worktreePath;
    const args = [...baseArgs, "--chdir", cwd, ...watchedCommand(command)];
    return runInBwrap(args, opts, { live, maxTailChars });
  };
  const copies = sandboxCopies(exec, (p) => p, runOnHost);
  return {
    worktreePath: options.worktreePath,
    exec,
    ...copies,
    close: async () => {
      closed = true;
      const gone = await killAndWait(live);
      unregisterShutdown();
      if (gone) {
        await removePrivateDirs(dirs).pipe(runOnHost);
      }
    }
  };
};
var bwrap = (options) => {
  const userMounts = bwrapMounts(options?.mounts ?? []);
  assertBwrapUsable();
  const maxTailChars = options?.maxOutputTailChars ?? MAX_TAIL_CHARS;
  return markNativeSandboxProvider(
    createBindMountSandboxProvider({
      name: "bwrap",
      env: options?.env ?? {},
      sandboxHomedir: SANDBOX_HOME,
      create: async (createOptions) => createHandle(createOptions, { maxTailChars, userMounts })
    })
  );
};

export { bwrap };
//# sourceMappingURL=bwrap.js.map
//# sourceMappingURL=bwrap.js.map