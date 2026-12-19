import { createRequire } from 'node:module';
import { isGone, nextPollMs, procChildrenFile, startTimeOf, procStatFile, movedRoot } from './chunk-EMDXFTNK.js';
import { registerShutdown } from './chunk-EXYXBRCX.js';
import { readFileSync, renameSync, rmSync } from 'fs';

createRequire(import.meta.url);
var SHUTDOWN_WAIT_MS = 5e3;
var bestEffort = (step) => {
  try {
    step();
  } catch {
  }
};
var registerNativeSandboxShutdown = (killAll, dirs) => registerShutdown(() => {
  killAll();
  bestEffort(() => {
    renameSync(dirs.root, movedRoot(dirs));
  });
  bestEffort(() => {
    rmSync(dirs.closing, { recursive: true, force: true });
  });
});
var readProc = (file) => {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return void 0;
  }
};
var readStat = (pid) => pid === void 0 ? void 0 : readProc(procStatFile(pid));
var stateOf = (stat) => stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3);
var pollUntil = (check, deadline) => {
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  let wait;
  for (; ; ) {
    const result = check();
    if (result !== void 0 || performance.now() >= deadline) {
      return result;
    }
    wait = nextPollMs(wait);
    Atomics.wait(sleeper, 0, 0, wait);
  }
};
var stoppedChildren = (outer, deadline) => {
  try {
    process.kill(outer, "SIGSTOP");
  } catch {
    return void 0;
  }
  const stopped = pollUntil(() => {
    const stat = readStat(outer);
    if (stat === void 0 || /^[ZX]/u.test(stateOf(stat))) {
      return false;
    }
    return /^[Tt]/u.test(stateOf(stat)) ? true : void 0;
  }, deadline);
  if (stopped !== true) {
    return void 0;
  }
  const children = readProc(procChildrenFile(outer));
  if (children === void 0) {
    return void 0;
  }
  const found = [];
  for (const word of children.split(" ")) {
    if (word.trim() === "") {
      continue;
    }
    const pid = Number(word);
    const start = startTimeOf(readStat(pid));
    if (start === void 0) {
      return void 0;
    }
    found.push({ pid, start });
  }
  return found;
};
var sandboxPids = (sandbox, deadline) => {
  const { sandboxPid, sandboxStart, proc } = sandbox;
  const outerEnded = proc.exitCode !== null || proc.signalCode !== null;
  if (proc.pid !== void 0 && !outerEnded) {
    const children = stoppedChildren(proc.pid, deadline);
    if (children !== void 0) {
      return children;
    }
  }
  if (sandboxPid !== void 0 && sandboxStart !== void 0) {
    return [{ pid: sandboxPid, start: sandboxStart }];
  }
  if (sandboxPid !== void 0 && readStat(sandboxPid) === void 0) {
    return [];
  }
  return void 0;
};
var hasGone = ({ pid, start }) => isGone({ sandboxStart: start }, readStat(pid));
var registerBwrapShutdown = (live, root) => registerShutdown(() => {
  const deadline = performance.now() + SHUTDOWN_WAIT_MS;
  const found = [...live].map((sandbox) => {
    const pids = sandboxPids(sandbox, deadline);
    for (const sandboxPid of pids ?? []) {
      if (!hasGone(sandboxPid)) {
        bestEffort(() => {
          process.kill(sandboxPid.pid, "SIGKILL");
        });
      }
    }
    sandbox.proc.kill("SIGKILL");
    return pids;
  });
  const gone = found.every(
    (pids) => pids !== void 0 && pids.every(
      (sandboxPid) => pollUntil(
        () => hasGone(sandboxPid) ? true : void 0,
        deadline
      ) === true
    )
  );
  if (gone) {
    bestEffort(() => {
      rmSync(root, { recursive: true, force: true });
    });
  }
});

export { registerBwrapShutdown, registerNativeSandboxShutdown };
//# sourceMappingURL=chunk-ENWI3QUS.js.map
//# sourceMappingURL=chunk-ENWI3QUS.js.map