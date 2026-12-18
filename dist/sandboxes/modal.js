import { createRequire } from 'node:module';
import { assertNoOwnedOptions } from '../chunk-3ZXPZKGQ.js';
import { abortableInSandbox } from '../chunk-OFI4RFBL.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { stat, readdir } from 'fs/promises';
import { relative, sep, posix, join } from 'path';

createRequire(import.meta.url);

// src/sandboxes/modalExec.ts
var forEachLine = async (stream, onLine) => {
  let partial = "";
  for await (const chunk of stream) {
    const lines = (partial + chunk).split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines) {
      onLine(line);
    }
  }
  if (partial !== "") {
    onLine(partial);
  }
};
var drainInto = async (stream, tail) => {
  for await (const chunk of stream) {
    tail.push(chunk);
  }
};
var feedStdin = async (proc, stdin) => {
  if (stdin !== void 0 && stdin !== "") {
    await proc.stdin.writeText(stdin);
  }
  await proc.stdin.close();
};
var collectStreamed = async (proc, onLine, maxOutputTailChars) => {
  const stdoutTail = new BoundedTail(maxOutputTailChars, "\n");
  const stderrTail = new BoundedTail(maxOutputTailChars, "");
  await Promise.all([
    forEachLine(proc.stdout, (line) => {
      stdoutTail.push(line);
      onLine(line);
    }),
    drainInto(proc.stderr, stderrTail)
  ]);
  const exitCode = await proc.wait();
  return {
    stdout: stdoutTail.toString(),
    stderr: stderrTail.toString(),
    exitCode
  };
};
var collectBuffered = async (proc) => {
  const [stdout, stderr] = await Promise.all([
    proc.stdout.readText(),
    proc.stderr.readText()
  ]);
  const exitCode = await proc.wait();
  return { stdout, stderr, exitCode };
};

// src/sandboxes/modal.ts
var MODAL_REPO_PATH = "/workspace";
var DEFAULT_APP_NAME = "sandcastle";
var DEFAULT_TIMEOUT_MS = 60 * 60 * 1e3;
var DEFAULT_BASE_IMAGE = "node:24-bookworm";
var DEFAULT_IMAGE_COMMANDS = [
  "RUN npm install -g @anthropic-ai/claude-code && npm cache clean --force"
];
var MODAL_OWNED = [
  { path: ["create", "env"], use: "the `env` option" },
  { path: ["create", "timeoutMs"], use: "the `timeoutMs` option" }
];
var toClientParams = (options) => Object.fromEntries(
  Object.entries({
    tokenId: options?.tokenId,
    tokenSecret: options?.tokenSecret,
    environment: options?.environment
  }).filter(([, value]) => value !== void 0 && value !== "")
);
var toImage = (client, image) => {
  if (typeof image === "string" && image !== "") {
    return client.images.fromRegistry(image);
  }
  if (image !== void 0 && typeof image !== "string") {
    return image;
  }
  return client.images.fromRegistry(DEFAULT_BASE_IMAGE).dockerfileCommands(DEFAULT_IMAGE_COMMANDS);
};
var listFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => !entry.isDirectory()).map((entry) => join(entry.parentPath, entry.name));
};
var copyIn = async (sandbox, hostPath, sandboxPath) => {
  const info = await stat(hostPath);
  if (!info.isDirectory()) {
    await sandbox.filesystem.copyFromLocal(hostPath, sandboxPath);
    return;
  }
  await sandbox.filesystem.makeDirectory(sandboxPath);
  const files = await listFiles(hostPath);
  await files.reduce(async (previous, file) => {
    await previous;
    const rel = relative(hostPath, file).split(sep).join("/");
    await sandbox.filesystem.copyFromLocal(file, posix.join(sandboxPath, rel));
  }, Promise.resolve());
};
var setUpOrTerminate = async (sandbox) => {
  try {
    await sandbox.filesystem.makeDirectory(MODAL_REPO_PATH);
  } catch (error) {
    await sandbox.terminate().catch(() => void 0);
    throw new Error(
      `modal(): could not create ${MODAL_REPO_PATH}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
};
var makeHandle = (client, sandbox, maxOutputTailChars) => ({
  worktreePath: MODAL_REPO_PATH,
  sandboxId: sandbox.sandboxId,
  // Commands already run as root, so `sudo` needs nothing more.
  exec: async (command, opts) => {
    const run = async (line, { env, stdin, onLine }) => {
      const proc = await sandbox.exec(["sh", "-c", line], {
        workdir: opts?.cwd ?? MODAL_REPO_PATH,
        ...env === void 0 ? {} : { env: { ...env } }
      });
      await feedStdin(proc, stdin);
      return onLine ? collectStreamed(proc, onLine, maxOutputTailChars) : collectBuffered(proc);
    };
    return abortableInSandbox(command, opts ?? {}, {
      start: async (marked, env) => run(marked, { env, stdin: opts?.stdin, onLine: opts?.onLine }),
      run: async (script) => run(script, {})
    });
  },
  copyIn: async (hostPath, sandboxPath) => copyIn(sandbox, hostPath, sandboxPath),
  copyFileOut: async (sandboxPath, hostPath) => sandbox.filesystem.copyToLocal(sandboxPath, hostPath),
  close: async () => {
    try {
      await sandbox.terminate();
    } finally {
      client.close();
    }
  }
});
var modal = (options) => {
  assertNoOwnedOptions("modal", options, MODAL_OWNED);
  return createIsolatedSandboxProvider({
    name: "modal",
    // Modal runs every command as root, where Claude Code refuses
    // --dangerously-skip-permissions unless it knows it is in a sandbox.
    env: { IS_SANDBOX: "1", ...options?.env },
    create: async (createOptions) => {
      const { ModalClient } = await import('modal');
      const client = new ModalClient(toClientParams(options));
      try {
        const app = await client.apps.fromName(
          options?.appName ?? DEFAULT_APP_NAME,
          { createIfMissing: true }
        );
        const sandbox = await client.sandboxes.create(
          app,
          toImage(client, options?.image),
          {
            ...options?.create,
            timeoutMs: options?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
            env: createOptions.env
          }
        );
        await setUpOrTerminate(sandbox);
        return makeHandle(
          client,
          sandbox,
          options?.maxOutputTailChars ?? MAX_TAIL_CHARS
        );
      } catch (error) {
        client.close();
        throw error;
      }
    }
  });
};

export { modal };
//# sourceMappingURL=modal.js.map
//# sourceMappingURL=modal.js.map