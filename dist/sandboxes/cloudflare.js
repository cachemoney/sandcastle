import { createRequire } from 'node:module';
import { registerShutdown } from '../chunk-EXYXBRCX.js';
import { SANDBOX_PROVIDER_HOST_ENV } from '../chunk-N3Y256DB.js';
import { shellEscape } from '../chunk-CEEPO5UG.js';
import { VERSION } from '../chunk-KBWUNK7P.js';
import '../chunk-GU7NJ46V.js';
import { Effect_exports, Config_exports, Data_exports } from '../chunk-ZE6M3BKM.js';
import '../chunk-3ZXPZKGQ.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { randomUUID } from 'crypto';
import { setTimeout } from 'timers/promises';
import { once } from 'events';
import { request, IncomingMessage } from 'http';
import { request as request$1 } from 'https';
import { createWriteStream, createReadStream } from 'fs';
import { mkdir, stat, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { pipeline } from 'stream/promises';
import { spawn } from 'child_process';

createRequire(import.meta.url);

// src/sandboxes/cloudflareConfig.ts
var [URL_VAR, TOKEN_VAR] = SANDBOX_PROVIDER_HOST_ENV.cloudflare;
var fromEnv = Effect_exports.all([
  Config_exports.string(URL_VAR).pipe(Config_exports.withDefault("")),
  Config_exports.string(TOKEN_VAR).pipe(Config_exports.withDefault(""))
]);
var setOr = (option, fallback) => option === void 0 || option === "" ? fallback : option;
var resolveBridge = async (options) => {
  const [envUrl, envToken] = await Effect_exports.runPromise(fromEnv);
  const url = setOr(options.url, envUrl);
  const token = setOr(options.token, envToken);
  if (url === "") {
    throw new Error(
      `cloudflare(): no bridge URL. Set ${URL_VAR}, or pass the url option.`
    );
  }
  if (token === "") {
    throw new Error(
      `cloudflare(): no bridge token. Set ${TOKEN_VAR}, or pass the token option.`
    );
  }
  return { url, token };
};
var CloudflareBridgeError = class extends Data_exports.TaggedError(
  "CloudflareBridgeError"
) {
};
var isStream = (body) => typeof body === "object" && body !== null && "pipe" in body && typeof body.pipe === "function";
var readText = async (response) => {
  const chunks = [];
  for await (const chunk of response) {
    if (chunk instanceof Uint8Array) chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
};
var errorText = (text) => {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && "error" in parsed && typeof parsed.error === "string") {
      return parsed.error;
    }
  } catch {
  }
  return text.trim().slice(0, 500);
};
var checkStatus = async (request, response) => {
  const status = response.statusCode ?? 0;
  if (status < 400) return response;
  const text = errorText(await readText(response));
  throw new CloudflareBridgeError({
    message: `cloudflare(): ${request.what} failed: HTTP ${String(status)}: ${text}`,
    status
  });
};
var exchange = async (bridge, request$2) => {
  const url = new URL(request$2.path, bridge.url);
  const send = url.protocol === "http:" ? request : request$1;
  const json = request$2.body !== void 0 && !isStream(request$2.body);
  const req = send(url, {
    method: request$2.method,
    headers: {
      Authorization: `Bearer ${bridge.token}`,
      "User-Agent": `ai-hero-sandcastle/${VERSION}`,
      ...json ? { "Content-Type": "application/json" } : {}
    }
  });
  req.on("error", () => void 0);
  req.setTimeout(request$2.timeoutMs, () => {
    req.destroy(new Error(`no response for ${String(request$2.timeoutMs)} ms`));
  });
  if (isStream(request$2.body)) {
    request$2.body.on("error", (error) => {
      req.destroy(error);
    });
    request$2.body.pipe(req);
  } else {
    req.end(json ? JSON.stringify(request$2.body) : void 0);
  }
  const events = await once(req, "response");
  const [response] = events;
  if (!(response instanceof IncomingMessage)) {
    throw new TypeError("no response");
  }
  return response;
};
var bridgeRequest = async (bridge, request) => {
  const response = await exchange(bridge, request).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    throw new CloudflareBridgeError({
      message: `cloudflare(): ${request.what} failed: ${message}`,
      status: void 0,
      cause: error
    });
  });
  return checkStatus(request, response);
};
var bridgeJson = async (bridge, request) => {
  const text = await readText(await bridgeRequest(bridge, request));
  return text === "" ? void 0 : JSON.parse(text);
};

// src/sandboxes/cloudflareEvents.ts
var field = (value, key) => new Map(Object.entries(value)).get(key);
var parseEvent = (line) => {
  const value = JSON.parse(line);
  if (typeof value !== "object" || value === null) {
    throw new Error(`cloudflare(): unexpected event from the bridge: ${line}`);
  }
  const type = field(value, "type");
  const offset = field(value, "offset");
  const data = field(value, "data");
  if (type === "stdout" && typeof offset === "number" && typeof data === "string") {
    return { type, offset, data: Buffer.from(data, "base64") };
  }
  const exitCode = field(value, "exitCode");
  const stderr = field(value, "stderr");
  if (type === "exit" && typeof exitCode === "number" && typeof stderr === "string") {
    return { type, exitCode, stderr };
  }
  if (type === "heartbeat" || type === "lost") return { type };
  throw new Error(`cloudflare(): unexpected event from the bridge: ${line}`);
};

// src/sandboxes/cloudflareExec.ts
var EVENTS_IDLE_MS = 6e4;
var MAX_RECONNECTS = 6;
var outputSink = (onLine, maxTail) => {
  const tail = new BoundedTail(maxTail, onLine === void 0 ? "" : "\n");
  const decoder = new TextDecoder();
  let partial = "";
  const push = (text) => {
    if (onLine === void 0) {
      tail.push(text);
      return;
    }
    const lines = (partial + text).split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines) {
      tail.push(line);
      onLine(line);
    }
  };
  return {
    write: (bytes) => {
      push(decoder.decode(bytes, { stream: true }));
    },
    finish: () => {
      push(decoder.decode());
      if (partial !== "") {
        tail.push(partial);
        onLine?.(partial);
        partial = "";
      }
      return tail.toString();
    }
  };
};
var startExec = async (ctx, command, opts) => {
  const body = await bridgeJson(ctx.bridge, {
    method: "POST",
    path: `/v1/sandboxes/${ctx.sandboxId}/exec`,
    body: {
      command,
      cwd: opts?.cwd ?? ctx.worktreePath,
      env: ctx.env,
      root: opts?.sudo === true,
      ...opts?.stdin === void 0 ? {} : { stdin: opts.stdin }
    },
    timeoutMs: 12e4,
    what: `starting \`${command}\``
  });
  if (typeof body !== "object" || body === null || !("execId" in body) || typeof body.execId !== "string") {
    throw new Error("cloudflare(): the bridge returned no exec id");
  }
  return body.execId;
};
var connectionEvents = async function* (run) {
  const { ctx } = run;
  const query = `offset=${String(run.offset)}&stderrTail=${String(ctx.maxTail)}`;
  const response = await bridgeRequest(ctx.bridge, {
    method: "GET",
    path: `/v1/sandboxes/${ctx.sandboxId}/exec/${run.execId}/events?${query}`,
    timeoutMs: EVENTS_IDLE_MS,
    what: "streaming a command's output"
  });
  let buffered = "";
  for await (const chunk of response) {
    if (!(chunk instanceof Uint8Array)) continue;
    buffered += Buffer.from(chunk).toString("utf8");
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines) {
      if (line !== "") yield parseEvent(line);
    }
  }
};
var isFinal = (error) => error instanceof CloudflareBridgeError && error.status !== void 0 && error.status < 500;
var followConnection = async (run) => {
  for await (const event of connectionEvents(run)) {
    if (event.type === "stdout" && event.offset > run.offset) {
      const bytes = event.data;
      run.sink.write(
        bytes.subarray(bytes.length - (event.offset - run.offset))
      );
      run.offset = event.offset;
    } else if (event.type === "exit") {
      return event;
    } else if (event.type === "lost") {
      throw new CloudflareBridgeError({
        message: "cloudflare(): the command was lost: it ended without an exit code (did the Container stop?)",
        status: 410
      });
    }
  }
  return void 0;
};
var followToExit = async (run, failures) => {
  const before = run.offset;
  try {
    const exit = await followConnection(run);
    if (exit !== void 0) return exit;
  } catch (error) {
    if (isFinal(error) || failures >= MAX_RECONNECTS) throw error;
  }
  const next = run.offset > before ? 1 : failures + 1;
  if (next > MAX_RECONNECTS) {
    throw new Error("cloudflare(): the command's output stream kept closing");
  }
  await setTimeout(Math.min(250 * 2 ** next, 1e4));
  return followToExit(run, next);
};
var makeExec = (ctx) => async (command, opts) => {
  const sink = outputSink(opts?.onLine, ctx.maxTail);
  const execId = await startExec(ctx, command, opts);
  const run = { ctx, execId, sink, offset: 0 };
  const { exitCode, stderr } = await followToExit(run, 0);
  return { stdout: sink.finish(), stderr, exitCode };
};
var PART_BYTES = 64 * 1024 * 1024;
var filesPath = (ctx, sandboxPath) => `/v1/sandboxes/${ctx.sandboxId}/files?path=${encodeURIComponent(sandboxPath)}`;
var upload = async (ctx, part) => {
  const response = await bridgeRequest(ctx.bridge, {
    method: "PUT",
    path: filesPath(ctx, part.sandboxPath),
    body: createReadStream(part.hostPath, { start: part.start, end: part.end }),
    timeoutMs: 3e5,
    what: `copying ${part.hostPath} to ${part.sandboxPath}`
  });
  response.resume();
};
var uploadFile = async (ctx, file) => {
  const { hostPath, sandboxPath, size } = file;
  if (size <= PART_BYTES) {
    await upload(ctx, {
      hostPath,
      sandboxPath,
      start: 0,
      end: Math.max(size - 1, 0)
    });
    return;
  }
  const parts = Array.from(
    { length: Math.ceil(size / PART_BYTES) },
    (_, index) => ({
      hostPath,
      sandboxPath: `${sandboxPath}.sandcastle-part-${String(index)}`,
      start: index * PART_BYTES,
      end: Math.min((index + 1) * PART_BYTES, size) - 1
    })
  );
  await Promise.all(parts.map(async (part) => upload(ctx, part)));
  const quoted = parts.map((part) => shellEscape(part.sandboxPath)).join(" ");
  await ctx.run(
    `cat ${quoted} > ${shellEscape(sandboxPath)} && rm -f ${quoted}`
  );
};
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

// src/sandboxes/cloudflareFiles.ts
var copyDirIn = async (ctx, hostPath, sandboxPath) => {
  const id = randomUUID();
  const archive = join(tmpdir(), `sandcastle-copyin-${id}.tar.gz`);
  const sandboxArchive = `/tmp/sandcastle-copyin-${id}.tar.gz`;
  try {
    await tarDirectory(archive, hostPath);
    const { size } = await stat(archive);
    await uploadFile(ctx, {
      hostPath: archive,
      sandboxPath: sandboxArchive,
      size
    });
    const tar = shellEscape(sandboxArchive);
    const dest = shellEscape(sandboxPath);
    await ctx.run(
      `mkdir -p ${dest} && tar -xzf ${tar} -C ${dest}; s=$?; rm -f ${tar}; exit $s`
    );
  } finally {
    await rm(archive, { force: true });
  }
};
var makeCopyIn = (ctx) => async (hostPath, sandboxPath) => {
  const info = await stat(hostPath);
  if (info.isDirectory()) {
    await copyDirIn(ctx, hostPath, sandboxPath);
    return;
  }
  await uploadFile(ctx, { hostPath, sandboxPath, size: info.size });
  const mode = (info.mode % 512).toString(8);
  await ctx.run(`chmod ${mode} ${shellEscape(sandboxPath)}`);
};
var makeCopyFileOut = (ctx) => async (sandboxPath, hostPath) => {
  const response = await bridgeRequest(ctx.bridge, {
    method: "GET",
    path: filesPath(ctx, sandboxPath),
    timeoutMs: 3e5,
    what: `copying ${sandboxPath} out`
  });
  await mkdir(dirname(hostPath), { recursive: true });
  await pipeline(response, createWriteStream(hostPath));
};
var DELETE_SCRIPT = "fetch(process.argv[1], { method: 'DELETE', headers: { Authorization: 'Bearer ' + process.env.SANDCASTLE_CLOUDFLARE_TOKEN } }).catch(() => {});";
var registerSandboxDeletion = (url, token, sandboxId) => registerShutdown(() => {
  const target = new URL(`/v1/sandboxes/${sandboxId}`, url).toString();
  spawn(process.execPath, ["-e", DELETE_SCRIPT, target], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env, SANDCASTLE_CLOUDFLARE_TOKEN: token }
  }).unref();
});

// src/sandboxes/cloudflare.ts
var BRIDGE_PROTOCOL = 1;
var WORKTREE_PATH = "/home/agent/workspace";
var checkProtocol = (created) => {
  const protocol = typeof created === "object" && created !== null && "protocol" in created ? created.protocol : void 0;
  if (protocol !== BRIDGE_PROTOCOL) {
    throw new Error(
      `cloudflare(): the bridge speaks protocol ${String(protocol)}, but this Sandcastle needs ${String(BRIDGE_PROTOCOL)}. Redeploy the bridge from this Sandcastle version.`
    );
  }
};
var destroy = async (bridge, sandboxId) => {
  await bridgeJson(bridge, {
    method: "DELETE",
    path: `/v1/sandboxes/${sandboxId}`,
    timeoutMs: 6e4,
    what: `destroying sandbox ${sandboxId}`
  });
};
var startSandbox = async ({ bridge, sandboxId, exec }, options) => {
  const created = await bridgeJson(bridge, {
    method: "POST",
    path: `/v1/sandboxes/${sandboxId}`,
    body: {
      instance: options?.instance,
      inactivityTimeoutMs: options?.inactivityTimeoutMs
    },
    // The first start after a deploy pulls the image, which takes minutes.
    timeoutMs: 6e5,
    what: "creating a sandbox"
  });
  checkProtocol(created);
  const mkdir2 = await exec(`mkdir -p ${WORKTREE_PATH}`, { cwd: "/" });
  if (mkdir2.exitCode !== 0) {
    throw new Error(
      `cloudflare(): could not create ${WORKTREE_PATH}: ${mkdir2.stderr.trim()}`
    );
  }
};
var makeHandle = ({ bridge, sandboxId, exec }, unregisterShutdown) => {
  const run = async (command) => {
    const result = await exec(command, { cwd: "/" });
    if (result.exitCode !== 0) {
      throw new Error(
        `cloudflare(): \`${command}\` exited with ${String(result.exitCode)}: ${result.stderr.trim()}`
      );
    }
  };
  const files = { bridge, sandboxId, run };
  return {
    worktreePath: WORKTREE_PATH,
    sandboxId,
    exec,
    copyIn: makeCopyIn(files),
    copyFileOut: makeCopyFileOut(files),
    close: async () => {
      await destroy(bridge, sandboxId);
      unregisterShutdown();
    }
  };
};
var cloudflare = (options) => createIsolatedSandboxProvider({
  name: "cloudflare",
  env: options?.env,
  create: async ({ env }) => {
    const bridge = await resolveBridge(options ?? {});
    const sandboxId = `sandcastle-${randomUUID()}`;
    const unregister = registerSandboxDeletion(
      bridge.url,
      bridge.token,
      sandboxId
    );
    const exec = makeExec({
      bridge,
      sandboxId,
      worktreePath: WORKTREE_PATH,
      env,
      maxTail: options?.maxOutputTailChars ?? MAX_TAIL_CHARS
    });
    try {
      const sandbox = { bridge, sandboxId, exec };
      await startSandbox(sandbox, options);
      return makeHandle(sandbox, unregister);
    } catch (error) {
      await destroy(bridge, sandboxId).catch(() => void 0);
      unregister();
      throw error;
    }
  }
});

export { cloudflare };
//# sourceMappingURL=cloudflare.js.map
//# sourceMappingURL=cloudflare.js.map