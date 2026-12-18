import { createRequire } from 'node:module';
import { registerShutdown } from './chunk-EXYXBRCX.js';
import { spawn } from 'child_process';
import { once } from 'events';

createRequire(import.meta.url);
var execHostShell = (command, options) => new Promise((resolve, reject) => {
  const signals = options.signals.filter(
    (s) => s !== void 0
  );
  const aborted = signals.find((s) => s.aborted);
  if (aborted) {
    reject(abortError(command, aborted));
    return;
  }
  const usesProcessGroup = process.platform !== "win32";
  const child = spawn(command, {
    cwd: options.cwd,
    shell: true,
    detached: usesProcessGroup
  });
  const tree = treeKiller(child, usesProcessGroup);
  const stopListening = onAnyAbort(signals, (signal) => {
    tree.kill();
    reject(abortError(command, signal));
  });
  const unregisterShutdown = registerShutdown(tree.kill);
  const finish = () => {
    tree.markExited();
    stopListening();
    unregisterShutdown();
  };
  const output = collectOutput(child);
  child.on("error", (err) => {
    finish();
    reject(err);
  });
  child.on("close", (code, killSignal) => {
    finish();
    if (code === 0) {
      resolve({ stdout: output.stdout, stderr: output.stderr });
      return;
    }
    reject(commandFailed(command, output, { code, signal: killSignal }));
  });
});
var treeKiller = (child, usesProcessGroup) => {
  let exited = false;
  const kill = () => {
    if (exited || child.pid === void 0) {
      return;
    }
    try {
      if (usesProcessGroup) {
        process.kill(-child.pid, "SIGKILL");
      } else {
        child.kill("SIGKILL");
      }
    } catch {
    }
  };
  const markExited = () => {
    exited = true;
  };
  return { kill, markExited };
};
var onAnyAbort = (signals, onAbort) => {
  const listeners = signals.map((signal) => {
    const listener = () => {
      onAbort(signal);
    };
    signal.addEventListener("abort", listener);
    return { signal, listener };
  });
  return () => {
    for (const { signal, listener } of listeners) {
      signal.removeEventListener("abort", listener);
    }
  };
};
var collectOutput = (child) => {
  const output = { stdout: "", stderr: "" };
  child.stdout?.setEncoding("utf8").on("data", (d) => {
    output.stdout += d;
  });
  child.stderr?.setEncoding("utf8").on("data", (d) => {
    output.stderr += d;
  });
  return output;
};
var commandFailed = (command, output, exit) => Object.assign(new Error(`Command failed: ${command}
${output.stderr}`), {
  code: exit.code,
  signal: exit.signal,
  stdout: output.stdout,
  stderr: output.stderr
});
var abortError = (command, signal) => Object.assign(
  new Error(`Command aborted: ${command} (${String(signal.reason)})`),
  { name: "AbortError" }
);

// src/sandboxes/hostProcessTree.ts
var killWindowsTree = async (pid) => {
  if (pid === void 0) {
    return;
  }
  const taskkill = spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
    stdio: "ignore"
  });
  await once(taskkill, "close").catch(() => void 0);
};
var watchProcessTree = (proc) => {
  if (process.platform === "win32") {
    return {
      kill: async () => killWindowsTree(proc.pid),
      settled: () => void 0
    };
  }
  const tree = treeKiller(proc, true);
  const unregisterShutdown = registerShutdown(tree.kill);
  return {
    kill: async () => {
      tree.kill();
    },
    settled: () => {
      tree.markExited();
      unregisterShutdown();
    }
  };
};

export { execHostShell, watchProcessTree };
//# sourceMappingURL=chunk-F5H5UOW2.js.map
//# sourceMappingURL=chunk-F5H5UOW2.js.map