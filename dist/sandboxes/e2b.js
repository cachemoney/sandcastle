import { createRequire } from 'node:module';
import { shellEscape } from '../chunk-LREIYC3A.js';
import { VERSION } from '../chunk-S2SYTR34.js';
import '../chunk-ZCTHPWMG.js';
import '../chunk-ZFRZMFKI.js';
import { assertNoOwnedOptions } from '../chunk-3ZXPZKGQ.js';
import { abortableInSandbox } from '../chunk-OFI4RFBL.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { mkdir, writeFile, stat, rm, readFile } from 'fs/promises';
import { dirname, join } from 'path';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { once } from 'events';
import { tmpdir } from 'os';

createRequire(import.meta.url);

// src/sandboxes/e2bExec.ts
var deliverStdin = async (handle, stdin) => {
  try {
    if (stdin !== "") {
      await handle.sendStdin(stdin);
    }
    await handle.closeStdin();
  } catch (error) {
    if (!(error instanceof Error && error.name === "NotFoundError")) {
      await handle.kill().catch(() => void 0);
      throw error;
    }
  }
};
var isExitError = (ExitError, error) => error instanceof ExitError;
var waitForExit = async (ExitError, handle) => {
  try {
    const { stdout, stderr, exitCode } = await handle.wait();
    return { stdout, stderr, exitCode };
  } catch (error) {
    if (!isExitError(ExitError, error)) {
      throw error;
    }
    const { stdout, stderr, exitCode } = error;
    return { stdout, stderr, exitCode };
  }
};
var lineStreams = (onLine, maxTail) => {
  const stdoutTail = new BoundedTail(maxTail, "\n");
  const stderrTail = new BoundedTail(maxTail, "");
  let partial = "";
  return {
    onStdout: (chunk) => {
      const lines = (partial + chunk).split("\n");
      partial = lines.pop() ?? "";
      for (const line of lines) {
        stdoutTail.push(line);
        onLine(line);
      }
    },
    onStderr: (chunk) => {
      stderrTail.push(chunk);
    },
    finish: (exitCode) => {
      if (partial !== "") {
        stdoutTail.push(partial);
        onLine(partial);
        partial = "";
      }
      return {
        stdout: stdoutTail.toString(),
        stderr: stderrTail.toString(),
        exitCode
      };
    }
  };
};
var runCommand = async ({ ExitError, sandbox, worktreePath, maxTail }, command, opts) => {
  const streams = opts?.onLine === void 0 ? void 0 : lineStreams(opts.onLine, maxTail);
  const handle = await sandbox.commands.run(command, {
    background: true,
    cwd: opts.cwd ?? worktreePath,
    ...opts.sudo === true ? { user: "root" } : {},
    ...opts.envs === void 0 ? {} : { envs: { ...opts.envs } },
    stdin: opts.stdin !== void 0,
    timeoutMs: 0,
    ...streams === void 0 ? {} : { onStdout: streams.onStdout, onStderr: streams.onStderr }
  });
  if (opts.stdin !== void 0) {
    await deliverStdin(handle, opts.stdin);
  }
  const result = await waitForExit(ExitError, handle);
  return streams === void 0 ? result : streams.finish(result.exitCode);
};
var makeExec = (context) => async (command, opts) => abortableInSandbox(command, opts ?? {}, {
  start: async (marked, envs) => runCommand(context, marked, { ...opts, envs }),
  run: async (script, { sudo }) => runCommand(context, script, { sudo })
});
var OCTET = { useOctetStream: true };
var fileBlob = async (path) => new Blob([await readFile(path)]);
var tarDirectory = async (archive, dir) => {
  const child = spawn("tar", ["-czf", archive, "-C", dir, "."], {
    stdio: ["ignore", "ignore", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  await once(child, "close");
  if (child.exitCode !== 0) {
    throw new Error(
      `tar exited with ${String(child.exitCode)}: ${stderr.trim()}`
    );
  }
};
var runToEnd = async (sandbox, command) => {
  const result = await sandbox.commands.run(command, { timeoutMs: 0 });
  return result.stdout;
};
var copyDirIn = async (sandbox, hostPath, sandboxPath) => {
  const id = randomUUID();
  const tarPath = join(tmpdir(), `sandcastle-copyin-${id}.tar.gz`);
  const sandboxTarPath = `/tmp/sandcastle-copyin-${id}.tar.gz`;
  const tar = shellEscape(sandboxTarPath);
  try {
    await tarDirectory(tarPath, hostPath);
    await sandbox.files.write(sandboxTarPath, await fileBlob(tarPath), OCTET);
    const dest = shellEscape(sandboxPath);
    await runToEnd(
      sandbox,
      `mkdir -p ${dest} && tar -xzf ${tar} -C ${dest}; s=$?; rm -f ${tar}; exit $s`
    );
  } finally {
    await rm(tarPath, { force: true });
  }
};
var makeCopyIn = (sandbox) => async (hostPath, sandboxPath) => {
  const info = await stat(hostPath);
  if (info.isDirectory()) {
    await copyDirIn(sandbox, hostPath, sandboxPath);
    return;
  }
  await sandbox.files.write(sandboxPath, await fileBlob(hostPath), OCTET);
  const mode = (info.mode % 512).toString(8);
  await runToEnd(sandbox, `chmod ${mode} ${shellEscape(sandboxPath)}`);
};

// src/sandboxes/e2b.ts
var DEFAULT_TIMEOUT_MS = 30 * 60 * 1e3;
var E2B_OWNED = [
  { path: ["envs"], use: "the `env` option" },
  {
    path: ["lifecycle"],
    use: "`timeoutMs` (the sandbox is always killed when it runs out, never paused)"
  }
];
var whyFailed = (error) => {
  if (error instanceof Error && "stderr" in error && typeof error.stderr === "string" && error.stderr.trim() !== "") {
    return error.stderr.trim();
  }
  return error instanceof Error ? error.message : String(error);
};
var prepareWorktree = async (sandbox) => {
  const mkdirCommand = 'mkdir -p "$HOME/workspace" && cd "$HOME/workspace" && pwd';
  try {
    const out = await runToEnd(sandbox, mkdirCommand);
    return out.trim();
  } catch (error) {
    await sandbox.kill().catch(() => void 0);
    throw new Error(
      `e2b(): could not create $HOME/workspace: ${whyFailed(error)}`,
      { cause: error }
    );
  }
};
var e2b = (options) => {
  assertNoOwnedOptions("e2b", options, E2B_OWNED);
  const {
    env,
    maxOutputTailChars: maxTail = MAX_TAIL_CHARS,
    apiKey,
    ...sdkOptions
  } = options ?? {};
  return createIsolatedSandboxProvider({
    name: "e2b",
    env,
    create: async (createOptions) => {
      const {
        Sandbox: E2BSandbox,
        CommandExitError: ExitError,
        ConnectionConfig
      } = await import('e2b');
      ConnectionConfig.setIntegration(`ai-hero-sandcastle/${VERSION}`);
      const sandbox = await E2BSandbox.create({
        ...sdkOptions,
        // An empty key counts as unset, so the SDK reads E2B_API_KEY
        ...apiKey === void 0 || apiKey === "" ? {} : { apiKey },
        timeoutMs: sdkOptions.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        envs: createOptions.env,
        lifecycle: { onTimeout: "kill", autoResume: false }
      });
      const worktreePath = await prepareWorktree(sandbox);
      return {
        worktreePath,
        sandboxId: sandbox.sandboxId,
        exec: makeExec({ ExitError, sandbox, worktreePath, maxTail }),
        copyIn: makeCopyIn(sandbox),
        copyFileOut: async (sandboxPath, hostPath) => {
          const content = await sandbox.files.read(sandboxPath, {
            format: "bytes"
          });
          await mkdir(dirname(hostPath), { recursive: true });
          await writeFile(hostPath, content);
        },
        close: async () => {
          await sandbox.kill();
        }
      };
    }
  });
};

export { e2b };
//# sourceMappingURL=e2b.js.map
//# sourceMappingURL=e2b.js.map