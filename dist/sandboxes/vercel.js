import { createRequire } from 'node:module';
import { SANDBOX_PROVIDER_HOST_ENV } from '../chunk-N3Y256DB.js';
import { assertNoOwnedOptions } from '../chunk-3ZXPZKGQ.js';
import { abortableInSandbox, markedCommand } from '../chunk-OFI4RFBL.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { spawn } from 'child_process';
import { once } from 'events';
import { mkdir, writeFile, stat, readFile, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { randomUUID } from 'crypto';
import { Writable } from 'stream';

createRequire(import.meta.url);

// src/sandboxes/vercelAuth.ts
var setOrUndefined = (value) => value === "" ? void 0 : value;
var resolveVercelAuth = (options) => {
  const { env } = process;
  const [TOKEN, TEAM_ID, PROJECT_ID] = SANDBOX_PROVIDER_HOST_ENV.vercel;
  const tokenOption = setOrUndefined(options?.token);
  const teamIdOption = setOrUndefined(options?.teamId);
  const projectIdOption = setOrUndefined(options?.projectId);
  const token = tokenOption ?? setOrUndefined(env[TOKEN]);
  if (token === void 0) {
    return {
      ...teamIdOption === void 0 ? {} : { teamId: teamIdOption },
      ...projectIdOption === void 0 ? {} : { projectId: projectIdOption }
    };
  }
  const teamId = teamIdOption ?? setOrUndefined(env[TEAM_ID]);
  const projectId = projectIdOption ?? setOrUndefined(env[PROJECT_ID]);
  const missing = [
    teamId === void 0 ? "VERCEL_TEAM_ID (or the teamId option)" : null,
    projectId === void 0 ? "VERCEL_PROJECT_ID (or the projectId option)" : null
  ].filter((name) => name !== null);
  if (missing.length > 0) {
    const source = tokenOption === void 0 ? "VERCEL_TOKEN" : "the token option";
    throw new Error(
      `vercel(): ${source} is set, but a Vercel token also needs a team and project id. Missing: ${missing.join(", ")}.`
    );
  }
  return { token, teamId, projectId };
};

// src/sandboxes/vercelOptions.ts
var VERCEL_REMOVED = [
  {
    path: ["template"],
    use: "`image` (`runtime` on `@vercel/sandbox` 4.x and earlier)"
  },
  { path: ["timeoutMs"], use: "`timeout`" }
];
var assertNoRemovedVercelOptions = (options) => {
  assertNoOwnedOptions("vercel", options, VERCEL_REMOVED);
};
var toCreateParams = (options, env) => {
  const {
    token: _token,
    teamId: _teamId,
    projectId: _projectId,
    env: _env,
    maxOutputTailChars: _maxOutputTailChars,
    ...sdkOptions
  } = options ?? {};
  return {
    ...sdkOptions,
    // Vercel defaults to persistent, which snapshots the sandbox on stop().
    persistent: sdkOptions.persistent ?? false,
    env,
    ...resolveVercelAuth(options)
  };
};
var withStdin = async (sandbox, command, stdin) => {
  if (stdin === void 0) {
    return command;
  }
  const stdinPath = `/tmp/sandcastle-stdin-${randomUUID()}`;
  await sandbox.writeFiles([{ path: stdinPath, content: Buffer.from(stdin) }]);
  return `{ rm -f ${stdinPath}; ${command}
} < ${stdinPath}`;
};
var lineWritable = (onLine, tail) => {
  let partial = "";
  const flush = () => {
    if (partial) {
      tail.push(partial);
      onLine(partial);
      partial = "";
    }
  };
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      const text = partial + chunk.toString();
      const lines = text.split("\n");
      partial = lines.pop() ?? "";
      for (const line of lines) {
        tail.push(line);
        onLine(line);
      }
      callback();
    },
    final(callback) {
      flush();
      callback();
    }
  });
  return { stream, flush };
};
var tailWritable = (tail) => new Writable({
  write(chunk, _encoding, callback) {
    tail.push(chunk.toString());
    callback();
  }
});
var execStreamed = async (sandbox, params, {
  onLine,
  maxOutputTailChars
}) => {
  const stdoutTail = new BoundedTail(maxOutputTailChars, "\n");
  const stderrTail = new BoundedTail(maxOutputTailChars, "");
  const stdout = lineWritable(onLine, stdoutTail);
  const result = await sandbox.runCommand({
    ...params,
    stdout: stdout.stream,
    stderr: tailWritable(stderrTail)
  });
  stdout.flush();
  return {
    stdout: stdoutTail.toString(),
    stderr: stderrTail.toString(),
    exitCode: result.exitCode
  };
};
var execBuffered = async (sandbox, params) => {
  const result = await sandbox.runCommand(params);
  const stdout = await result.stdout();
  const stderr = await result.stderr();
  return { stdout, stderr, exitCode: result.exitCode };
};
var vercelExec = (sandbox, {
  cwd,
  maxOutputTailChars
}) => async (command, opts) => abortableInSandbox(command, opts ?? {}, {
  start: async (marked, env) => {
    const params = {
      cmd: "sh",
      args: [
        "-c",
        await withStdin(sandbox, markedCommand(marked, env), opts?.stdin)
      ],
      cwd: opts?.cwd ?? cwd,
      ...opts?.sudo === true ? { sudo: true } : {}
    };
    return opts?.onLine ? execStreamed(sandbox, params, {
      onLine: opts.onLine,
      maxOutputTailChars
    }) : execBuffered(sandbox, params);
  },
  run: async (script, { sudo }) => execBuffered(sandbox, {
    cmd: "sh",
    args: ["-c", script],
    ...sudo ? { sudo: true } : {}
  })
});

// src/sandboxes/vercel.ts
var VERCEL_REPO_PATH = "/vercel/sandbox/workspace";
var setUpOrStop = async (sandbox, setUp) => {
  try {
    await setUp();
  } catch (error) {
    try {
      await sandbox.stop();
    } catch {
    }
    throw error;
  }
};
var tarDirectory = async (archive, dir) => {
  const tar = spawn("tar", ["-czf", archive, "-C", dir, "."], {
    stdio: ["ignore", "ignore", "pipe"]
  });
  let stderr = "";
  tar.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  await once(tar, "close");
  if (tar.exitCode !== 0) {
    throw new Error(
      `tar exited with ${String(tar.exitCode)}: ${stderr.trim()}`
    );
  }
};
var copyDirIn = async (sandbox, hostPath, sandboxPath) => {
  const tarPath = join(tmpdir(), `sandcastle-copyin-${Date.now()}.tar.gz`);
  await tarDirectory(tarPath, hostPath);
  try {
    const tarContent = await readFile(tarPath);
    const sandboxTarPath = `/tmp/sandcastle-copyin-${Date.now()}.tar.gz`;
    await sandbox.writeFiles([{ path: sandboxTarPath, content: tarContent }]);
    await sandbox.runCommand({
      cmd: "sh",
      args: [
        "-c",
        `mkdir -p "${sandboxPath}" && tar -xzf "${sandboxTarPath}" -C "${sandboxPath}" && rm -f "${sandboxTarPath}"`
      ]
    });
  } finally {
    await unlink(tarPath).catch(() => void 0);
  }
};
var makeWorktreeDir = async (sandbox) => {
  const mkdirResult = await sandbox.runCommand({
    cmd: "mkdir",
    args: ["-p", VERCEL_REPO_PATH]
  });
  if (mkdirResult.exitCode !== 0) {
    const stderr = await mkdirResult.stderr();
    throw new Error(
      `vercel(): could not create ${VERCEL_REPO_PATH}: ${stderr.trim()}`
    );
  }
};
var makeHandle = (sandbox, maxOutputTailChars) => ({
  worktreePath: VERCEL_REPO_PATH,
  sandboxId: sandbox.name,
  exec: vercelExec(sandbox, {
    cwd: VERCEL_REPO_PATH,
    maxOutputTailChars
  }),
  copyIn: async (hostPath, sandboxPath) => {
    const info = await stat(hostPath);
    if (info.isDirectory()) {
      await copyDirIn(sandbox, hostPath, sandboxPath);
    } else {
      const content = await readFile(hostPath);
      await sandbox.writeFiles([{ path: sandboxPath, content }]);
    }
  },
  copyFileOut: async (sandboxPath, hostPath) => {
    const buffer = await sandbox.readFileToBuffer({ path: sandboxPath });
    if (!buffer) {
      throw new Error(`File not found in Vercel sandbox: ${sandboxPath}`);
    }
    await mkdir(dirname(hostPath), { recursive: true });
    await writeFile(hostPath, buffer);
  },
  close: async () => {
    await sandbox.stop();
  }
});
var vercel = (options) => {
  assertNoRemovedVercelOptions(options);
  return createIsolatedSandboxProvider({
    name: "vercel",
    env: options?.env,
    create: async (createOptions) => {
      const { Sandbox } = await import('@vercel/sandbox');
      const sandbox = await Sandbox.create(
        toCreateParams(options, createOptions.env)
      );
      await setUpOrStop(sandbox, async () => makeWorktreeDir(sandbox));
      return makeHandle(sandbox, options?.maxOutputTailChars ?? MAX_TAIL_CHARS);
    }
  });
};

export { vercel };
//# sourceMappingURL=vercel.js.map
//# sourceMappingURL=vercel.js.map