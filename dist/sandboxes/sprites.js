import { createRequire } from 'node:module';
import { registerShutdown } from '../chunk-EXYXBRCX.js';
import { SANDBOX_PROVIDER_HOST_ENV } from '../chunk-N3Y256DB.js';
import { Effect_exports, Config_exports } from '../chunk-ZE6M3BKM.js';
import { assertNoOwnedOptions } from '../chunk-3ZXPZKGQ.js';
import { abortableInSandbox, markedCommand } from '../chunk-OFI4RFBL.js';
import { createIsolatedSandboxProvider } from '../chunk-3VQDYFOQ.js';
import { MAX_TAIL_CHARS, BoundedTail } from '../chunk-6NQPCXSG.js';
import { randomUUID } from 'crypto';
import { mkdir, writeFile, stat, readFile, readdir } from 'fs/promises';
import { posix, dirname, join, relative } from 'path';
import { once } from 'events';
import { spawn } from 'child_process';

createRequire(import.meta.url);
var shellEscape = (s) => `'${s.replaceAll("'", String.raw`'\''`)}'`;
var outputSink = (separator, maxChars, onLine) => {
  const chunks = [];
  const tail = new BoundedTail(maxChars, separator);
  let partial = "";
  const emit = (line) => {
    tail.push(line);
    onLine?.(line);
  };
  return {
    push: (chunk) => {
      if (maxChars === void 0) {
        chunks.push(chunk.toString());
        return;
      }
      if (onLine === void 0) {
        tail.push(chunk.toString());
        return;
      }
      const lines = (partial + chunk.toString()).split("\n");
      partial = lines.pop() ?? "";
      for (const line of lines) {
        emit(line);
      }
    },
    flush: () => {
      if (partial !== "") {
        emit(partial);
        partial = "";
      }
    },
    toString: () => maxChars === void 0 ? chunks.join("") : tail.toString()
  };
};
var stripUrlQueries = (text) => text.replaceAll(
  /(?<url>(?:wss?|https?):\/\/[^\s?#)]*)[?#][^\s)]*/giu,
  "$<url>"
);
var connectionError = (command, error) => {
  const sdkError = error instanceof Error ? error : new Error(String(error));
  const cause = new Error(stripUrlQueries(sdkError.message));
  cause.name = sdkError.name;
  cause.stack = sdkError.stack === void 0 ? void 0 : stripUrlQueries(sdkError.stack);
  return new Error(
    `sprites(): the connection failed: ${command} (${cause.message})`,
    { cause }
  );
};
var execInSprite = async (sprite, request) => {
  const { command, onLine, maxOutputTailChars } = request;
  const line = request.sudo === true ? `sudo sh -c ${shellEscape(command)}` : command;
  const proc = sprite.spawn("sh", ["-c", line], {
    cwd: request.cwd,
    env: request.env
  });
  const streamed = onLine !== void 0;
  const stdout = outputSink(
    "\n",
    streamed ? maxOutputTailChars : void 0,
    onLine
  );
  const stderr = outputSink("", streamed ? maxOutputTailChars : void 0);
  proc.stdout.on("data", stdout.push);
  proc.stderr.on("data", stderr.push);
  proc.once("spawn", () => {
    proc.stdin.end(request.stdin ?? "");
  });
  proc.on("error", () => void 0);
  const [exitArgs] = await Promise.all([
    once(proc, "exit"),
    once(proc.stdout, "end"),
    once(proc.stderr, "end")
  ]).catch((error) => {
    throw connectionError(command, error);
  });
  const exitCode = exitArgs?.[0];
  stdout.flush();
  if (typeof exitCode !== "number" || exitCode < 0) {
    throw new Error(
      `sprites(): the connection closed before the command exited: ${command}`
    );
  }
  return { stdout: stdout.toString(), stderr: stderr.toString(), exitCode };
};
var spriteExec = (sprite, context) => async (command, opts) => abortableInSandbox(command, opts ?? {}, {
  start: async (marked, markerEnv) => execInSprite(sprite, {
    ...context,
    ...opts,
    command: markedCommand(marked, markerEnv),
    cwd: opts?.cwd ?? context.cwd
  }),
  run: async (script, { sudo }) => execInSprite(sprite, { ...context, command: script, sudo })
});

// src/sandboxes/spritesToken.ts
var setOrUndefined = (value) => value === "" ? void 0 : value;
var envTokens = Effect_exports.all(
  SANDBOX_PROVIDER_HOST_ENV.sprites.map(
    (name) => Config_exports.string(name).pipe(Config_exports.withDefault(""))
  )
);
var resolveSpritesToken = async (option) => {
  const [plural, singular] = await Effect_exports.runPromise(envTokens);
  const token = setOrUndefined(option) ?? setOrUndefined(plural) ?? setOrUndefined(singular);
  if (token === void 0) {
    throw new Error(
      "sprites(): no Sprites token. Set SPRITES_TOKEN (or SPRITE_TOKEN), or pass the token option."
    );
  }
  return token;
};
var DELETE_SCRIPT = "fetch(process.argv[1], { method: 'DELETE', headers: { Authorization: 'Bearer ' + process.env.SANDCASTLE_SPRITES_TOKEN } }).catch(() => {});";
var registerSpriteDeletion = (baseURL, token, name) => registerShutdown(() => {
  const url = `${baseURL}/v1/sprites/${encodeURIComponent(name)}`;
  spawn(process.execPath, ["-e", DELETE_SCRIPT, url], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env, SANDCASTLE_SPRITES_TOKEN: token }
  }).unref();
});

// src/sandboxes/sprites.ts
var SPRITE_HOME = "/home/sprite";
var SPRITES_REPO_PATH = posix.join(SPRITE_HOME, "workspace");
var SPRITES_OWNED = [
  { path: ["create", "environment"], use: "the `env` option" }
];
var copyIntoSprite = async (sprite, hostPath, sandboxPath) => {
  const fs = sprite.filesystem();
  const info = await stat(hostPath);
  if (!info.isDirectory()) {
    await fs.writeFile(sandboxPath, await readFile(hostPath));
    return;
  }
  const entries = await readdir(hostPath, {
    withFileTypes: true,
    recursive: true
  });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
  await Promise.all(
    files.map(async (file) => {
      const parts = relative(hostPath, file).split(/[\\/]/u);
      await fs.writeFile(
        posix.join(sandboxPath, ...parts),
        await readFile(file)
      );
    })
  );
};
var isSpriteNotFound = (error) => error instanceof Error && "statusCode" in error && error.statusCode === 404;
var makeHandle = (sprite, { env, maxOutputTailChars, unregisterShutdown }) => ({
  worktreePath: SPRITES_REPO_PATH,
  // A Sprite is addressed by its name in the Sprites API and CLI.
  sandboxId: sprite.name,
  exec: spriteExec(sprite, {
    cwd: SPRITES_REPO_PATH,
    env,
    maxOutputTailChars
  }),
  copyIn: async (hostPath, sandboxPath) => copyIntoSprite(sprite, hostPath, sandboxPath),
  copyFileOut: async (sandboxPath, hostPath) => {
    const buffer = await sprite.filesystem().readFile(sandboxPath, null);
    await mkdir(dirname(hostPath), { recursive: true });
    await writeFile(hostPath, buffer);
  },
  close: async () => {
    await sprite.delete().catch((error) => {
      if (!isSpriteNotFound(error)) {
        throw error;
      }
    });
    unregisterShutdown();
  }
});
var makeWorktreeDir = async (sprite) => {
  const result = await execInSprite(sprite, {
    command: `mkdir -p ${SPRITES_REPO_PATH}`,
    cwd: SPRITE_HOME,
    env: {},
    maxOutputTailChars: MAX_TAIL_CHARS
  });
  if (result.exitCode !== 0) {
    throw new Error(
      `sprites(): could not create ${SPRITES_REPO_PATH}: ${result.stderr.trim()}`
    );
  }
};
var sprites = (options) => {
  assertNoOwnedOptions("sprites", options, SPRITES_OWNED);
  return createIsolatedSandboxProvider({
    name: "sprites",
    env: options?.env,
    create: async ({ env }) => {
      const token = await resolveSpritesToken(options?.token);
      const { SpritesClient } = await import('@fly/sprites');
      const client = new SpritesClient(token);
      const name = `sandcastle-${randomUUID()}`;
      const unregisterShutdown = registerSpriteDeletion(
        client.baseURL,
        token,
        name
      );
      try {
        const { config, ...rest } = options?.create ?? {};
        const sprite = await client.createSprite(name, config, rest);
        await makeWorktreeDir(sprite);
        return makeHandle(sprite, {
          env,
          maxOutputTailChars: options?.maxOutputTailChars ?? MAX_TAIL_CHARS,
          unregisterShutdown
        });
      } catch (error) {
        await client.deleteSprite(name).catch(() => void 0);
        unregisterShutdown();
        throw error;
      }
    }
  });
};

export { sprites };
//# sourceMappingURL=sprites.js.map
//# sourceMappingURL=sprites.js.map