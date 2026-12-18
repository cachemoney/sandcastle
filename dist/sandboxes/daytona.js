import { createRequire } from 'node:module';
import { assertNoOwnedOptions } from '../chunk-3ZXPZKGQ.js';
import { abortableInSandbox, markedCommand } from '../chunk-OFI4RFBL.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { stat, readdir } from 'fs/promises';
import { posix, join, relative } from 'path';

createRequire(import.meta.url);
var createWorkspaceFolder = async (sandbox) => {
  const workDir = await sandbox.getWorkDir() ?? await sandbox.getUserHomeDir() ?? "/home/daytona";
  const worktreePath = posix.join(workDir, "workspace");
  await sandbox.fs.createFolder(worktreePath, "755");
  return worktreePath;
};
var walkFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = join(dir, entry.name);
      return entry.isDirectory() ? walkFiles(full) : [full];
    })
  );
  return nested.flat();
};
var copyInToSandbox = async (sandbox, hostPath, sandboxPath) => {
  const info = await stat(hostPath);
  if (!info.isDirectory()) {
    await sandbox.fs.uploadFile(hostPath, sandboxPath);
    return;
  }
  const files = await walkFiles(hostPath);
  if (files.length === 0) {
    return;
  }
  await sandbox.fs.uploadFiles(
    files.map((file) => ({
      source: file,
      destination: join(sandboxPath, relative(hostPath, file))
    }))
  );
};

// src/sandboxes/daytonaSession.ts
var shellEscape = (s) => `'${s.replaceAll("'", String.raw`'\''`)}'`;
var cancellable = (run) => async (command, opts) => abortableInSandbox(command, opts ?? {}, {
  start: async (marked, env) => run(markedCommand(marked, env), opts),
  run: async (script, { sudo }) => run(script, { sudo })
});
var prepareCommand = async (sandbox, command, opts) => {
  const effectiveCommand = opts?.sudo === true ? `sudo sh -c ${shellEscape(command)}` : command;
  if (opts?.stdin === void 0) {
    return effectiveCommand;
  }
  const stdinPath = `/tmp/sandcastle-stdin-${crypto.randomUUID()}`;
  await sandbox.fs.uploadFile(Buffer.from(opts.stdin), stdinPath);
  return `{ rm -f ${stdinPath}; ${effectiveCommand}
} < ${stdinPath}`;
};
var probeSessionShell = async (sandbox, { sessionId, cmdId, pidPath }) => {
  const alive = await sandbox.process.executeCommand(`test ! -f ${pidPath} || kill -0 "$(cat ${pidPath})"`).then((r) => r.exitCode === 0).catch(() => true);
  if (alive) {
    return "alive";
  }
  const cmd = await sandbox.process.getSessionCommand(sessionId, cmdId).catch(() => void 0);
  return typeof cmd?.exitCode === "number" ? "exited" : "lost";
};
var streamSessionLogs = ({ sandbox, maxOutputTailChars }, { sessionId, cmdId }, onLine) => {
  const stdoutTail = new BoundedTail(maxOutputTailChars, "\n");
  const stderrTail = new BoundedTail(maxOutputTailChars, "");
  let partial = "";
  const done = sandbox.process.getSessionCommandLogs(
    sessionId,
    cmdId,
    (chunk) => {
      const lines = (partial + chunk).split("\n");
      partial = lines.pop() ?? "";
      for (const line of lines) {
        stdoutTail.push(line);
        onLine(line);
      }
    },
    (chunk) => {
      stderrTail.push(chunk);
    }
  );
  const flush = () => {
    if (partial) {
      stdoutTail.push(partial);
      onLine(partial);
    }
  };
  return { done, flush, stdoutTail, stderrTail };
};

// src/sandboxes/daytona.ts
var DAYTONA_OWNED = [
  { path: ["create", "envVars"], use: "the `env` option" }
];
var SESSION_WATCH_INTERVAL_MS = 15e3;
var toDaytonaConfig = (options) => {
  const { apiKey, apiUrl, target } = options ?? {};
  const config = {};
  if (apiKey !== void 0 && apiKey !== "") {
    config.apiKey = apiKey;
  }
  if (apiUrl !== void 0 && apiUrl !== "") {
    config.apiUrl = apiUrl;
  }
  if (target !== void 0 && target !== "") {
    config.target = target;
  }
  return config;
};
var watchSessionShell = (sandbox, session, command) => {
  let watchTimer;
  let watching = true;
  const gone = new Promise((resolve, reject) => {
    const scheduleCheck = () => {
      watchTimer = setTimeout(() => {
        check().catch(reject);
      }, SESSION_WATCH_INTERVAL_MS);
    };
    const check = async () => {
      const state = await probeSessionShell(sandbox, session);
      if (!watching) {
        return;
      }
      if (state === "alive") {
        scheduleCheck();
        return;
      }
      if (state === "exited") {
        resolve();
        return;
      }
      reject(
        new Error(
          `Daytona session shell exited before the command finished, so its exit code is unknown: ${command}`
        )
      );
    };
    scheduleCheck();
  });
  return {
    gone,
    stop: () => {
      watching = false;
      clearTimeout(watchTimer);
    }
  };
};
var execStreaming = async (context, {
  command,
  effectiveCommand,
  cwd
}, onLine) => {
  const { sandbox } = context;
  const sessionId = `sandcastle-${crypto.randomUUID()}`;
  const pidPath = `/tmp/${sessionId}.pid`;
  await sandbox.process.createSession(sessionId);
  try {
    const { cmdId } = await sandbox.process.executeSessionCommand(sessionId, {
      command: `echo $$ > ${pidPath}; ( cd ${cwd} && ${effectiveCommand}
)`,
      async: true
    });
    const logs = streamSessionLogs(context, { sessionId, cmdId }, onLine);
    logs.done.catch(() => void 0);
    const shell = watchSessionShell(
      sandbox,
      { sessionId, cmdId, pidPath },
      command
    );
    try {
      await Promise.race([logs.done, shell.gone]);
    } finally {
      shell.stop();
    }
    logs.flush();
    const cmdInfo = await sandbox.process.getSessionCommand(sessionId, cmdId);
    return {
      stdout: logs.stdoutTail.toString(),
      stderr: logs.stderrTail.toString(),
      exitCode: cmdInfo.exitCode ?? 0
    };
  } finally {
    await sandbox.process.deleteSession(sessionId).catch(() => void 0);
    await sandbox.process.executeCommand(`rm -f ${pidPath}`).catch(() => void 0);
  }
};
var daytonaExec = async (context, command, opts) => {
  const { sandbox, worktreePath } = context;
  const effectiveCommand = await prepareCommand(sandbox, command, opts);
  const cwd = opts?.cwd ?? worktreePath;
  if (opts?.onLine) {
    return execStreaming(
      context,
      { command, effectiveCommand, cwd },
      opts.onLine
    );
  }
  const response = await sandbox.process.executeCommand(effectiveCommand, cwd);
  return {
    stdout: response.result,
    stderr: response.exitCode === 0 ? "" : response.result,
    exitCode: response.exitCode
  };
};
var daytona = (options) => {
  assertNoOwnedOptions("daytona", options, DAYTONA_OWNED);
  return createIsolatedSandboxProvider({
    name: "daytona",
    env: options?.env,
    create: async (createOptions) => {
      const maxOutputTailChars = options?.maxOutputTailChars ?? MAX_TAIL_CHARS;
      const { Daytona } = await import('@daytona/sdk');
      const client = new Daytona(toDaytonaConfig(options));
      const createParams = options?.create;
      const envVars = createOptions.env;
      const sandbox = createParams !== void 0 && "image" in createParams ? await client.create({ ...createParams, envVars }) : await client.create({ ...createParams, envVars });
      const worktreePath = await createWorkspaceFolder(sandbox);
      const context = { sandbox, worktreePath, maxOutputTailChars };
      return {
        worktreePath,
        sandboxId: sandbox.id,
        exec: cancellable(
          async (command, opts) => daytonaExec(context, command, opts)
        ),
        copyIn: async (hostPath, sandboxPath) => copyInToSandbox(sandbox, hostPath, sandboxPath),
        copyFileOut: async (sandboxPath, hostPath) => {
          await sandbox.fs.downloadFile(sandboxPath, hostPath);
        },
        close: async () => {
          await client.delete(sandbox);
        }
      };
    }
  });
};

export { daytona };
//# sourceMappingURL=daytona.js.map
//# sourceMappingURL=daytona.js.map