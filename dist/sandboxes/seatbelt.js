import { createRequire } from 'node:module';
import { registerNativeSandboxShutdown } from '../chunk-ODWDQJXH.js';
import { providerConfig, assertSeatbeltUsable, SANDBOX_HOME, sandboxSetup, toHostPath, SANDBOX_EXEC, sandboxExecArgs } from '../chunk-HHMLH6HY.js';
import { sandboxCopies, removePrivateDirs, makePrivateDirs, collectOutput } from '../chunk-EMPATRXF.js';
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

createRequire(import.meta.url);
var killGroup = (proc) => {
  if (proc.pid === void 0) {
    return;
  }
  try {
    process.kill(-proc.pid, "SIGKILL");
  } catch {
  }
};
var WATCHDOG = 'read -r reply || kill -9 -- "-$1" 2>/dev/null';
var startWatchdog = (pgid) => {
  const watchdog = spawn("/bin/sh", ["-c", WATCHDOG, "sh", String(pgid)], {
    detached: true,
    stdio: ["pipe", "ignore", "ignore"]
  });
  watchdog.on("error", () => void 0);
  watchdog.stdin.on("error", () => void 0);
  return () => {
    watchdog.stdin.end("exit\n");
  };
};
var startInSeatbelt = (command, opts, sandbox) => {
  const { setup, live, maxTailChars } = sandbox;
  const proc = spawn(SANDBOX_EXEC, sandboxExecArgs(setup.policy, command), {
    cwd: opts.cwd,
    env: setup.env,
    detached: true,
    stdio: ["pipe", "pipe", "pipe"]
  });
  const standDown = proc.pid === void 0 ? () => void 0 : startWatchdog(proc.pid);
  live.add(proc);
  proc.on("exit", () => {
    killGroup(proc);
    standDown();
  });
  const output = collectOutput(proc, opts.onLine, maxTailChars);
  proc.stdin.on("error", () => void 0);
  proc.stdin.end(opts.stdin ?? "");
  const wait = async () => {
    try {
      await once(proc, "close");
      return { ...output(), exitCode: proc.exitCode ?? 1 };
    } finally {
      live.delete(proc);
    }
  };
  return {
    result: wait(),
    kill: async () => {
      killGroup(proc);
    }
  };
};
var runInSeatbelt = async (command, opts, sandbox) => abortable(opts.signal, () => startInSeatbelt(command, opts, sandbox));
var killAll = (live) => {
  for (const proc of live) {
    killGroup(proc);
  }
};
var killAndWait = async (live) => {
  const exits = [...live].map(async (proc) => once(proc, "close"));
  killAll(live);
  await Promise.allSettled(exits);
};

// src/sandboxes/seatbelt.ts
var runOnHost = async (effect) => effect.pipe(Effect_exports.provide(NodeFileSystem_exports.layer), Effect_exports.runPromise);
var prepare = async (options, config) => Effect_exports.gen(function* () {
  const dirs = yield* makePrivateDirs;
  const setup = yield* sandboxSetup(options, dirs, config);
  return { dirs, setup };
}).pipe(runOnHost);
var reportedDirs = (dirs) => ({
  sandboxHomedir: dirs.home,
  sandboxTmpdir: dirs.tmp
});
var createHandle = async (options, config) => {
  const { maxTailChars } = config;
  const { dirs, setup } = await prepare(options, config);
  const live = /* @__PURE__ */ new Set();
  const unregisterShutdown = registerNativeSandboxShutdown(() => {
    killAll(live);
  }, dirs);
  let closed = false;
  const hostPathOf = (p) => toHostPath(p, dirs, options.mounts);
  const exec = async (command, opts) => {
    if (opts?.sudo === true) {
      throw new Error(
        "seatbelt() has no root: exec with sudo: true isn't supported in a native sandbox. Use docker() for setup that needs root."
      );
    }
    if (closed) {
      throw new Error("seatbelt() sandbox is closed");
    }
    const cwd = opts?.cwd ?? options.worktreePath;
    return runInSeatbelt(
      command,
      { ...opts, cwd },
      { setup, live, maxTailChars }
    );
  };
  const copies = sandboxCopies(exec, hostPathOf, runOnHost);
  return {
    worktreePath: options.worktreePath,
    ...reportedDirs(dirs),
    exec,
    ...copies,
    close: async () => {
      closed = true;
      await killAndWait(live);
      unregisterShutdown();
      await removePrivateDirs(dirs).pipe(runOnHost);
    }
  };
};
var seatbelt = (options) => {
  const config = providerConfig(options ?? {});
  assertSeatbeltUsable();
  const maxTailChars = options?.maxOutputTailChars ?? MAX_TAIL_CHARS;
  return markNativeSandboxProvider(
    createBindMountSandboxProvider({
      name: "seatbelt",
      env: options?.env ?? {},
      sandboxHomedir: SANDBOX_HOME,
      create: async (createOptions) => createHandle(createOptions, { ...config, maxTailChars })
    })
  );
};

export { seatbelt };
//# sourceMappingURL=seatbelt.js.map
//# sourceMappingURL=seatbelt.js.map