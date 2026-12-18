import { createRequire } from 'node:module';
import { endStdin } from './chunk-TLX7AORR.js';
import { forEachLine } from './chunk-Z26UMIFH.js';
import { abortableInSandbox } from './chunk-OFI4RFBL.js';
import { BoundedTail } from './chunk-6NQPCXSG.js';
import { execFile, spawn } from 'child_process';
import { Socket } from 'net';
import { once } from 'events';
import { promisify } from 'util';

createRequire(import.meta.url);

// src/engineRunArgs.ts
var VALUE_SHORT_FLAGS = /* @__PURE__ */ new Set(["c", "h", "l", "p"]);
var flagsIn = (arg, owned) => {
  if (arg === "--" || !arg.startsWith("-") || arg === "-") {
    return [];
  }
  if (arg.startsWith("--")) {
    return [arg.split("=", 1)[0] ?? arg];
  }
  const flags = [];
  for (const letter of arg.slice(1)) {
    const flag = `-${letter}`;
    flags.push(flag);
    if (owned.has(flag) || VALUE_SHORT_FLAGS.has(letter)) {
      break;
    }
  }
  return flags;
};
var assertNoOwnedRunFlags = (runArgs, owned, where) => {
  const { provider, option = "runArgs" } = where;
  const byName = new Map(
    owned.flatMap((flag) => flag.names.map((name) => [name, flag]))
  );
  const names = new Set(byName.keys());
  for (const arg of runArgs) {
    for (const flag of flagsIn(arg, names)) {
      const found = byName.get(flag);
      if (found !== void 0) {
        const inArg = arg === flag ? "" : ` (in \`${arg}\`)`;
        throw new Error(
          `${provider}(): remove \`${flag}\`${inArg} from \`${option}\` and ${found.instead}: Sandcastle sets that flag itself, and each setting has one home.`
        );
      }
    }
  }
};
var checkedRunArgs = (provider, options, owned) => {
  const runArgs = options?.runArgs ?? [];
  assertNoOwnedRunFlags(runArgs, owned, { provider });
  return runArgs;
};
var DOCKER_OWNED_RUN_FLAGS = [
  { names: ["-e", "--env", "--env-file"], instead: "use the `env` option" },
  { names: ["-v", "--volume", "--mount"], instead: "use the `mounts` option" },
  {
    names: ["-u", "--user"],
    instead: "use the `containerUid` and `containerGid` options"
  },
  { names: ["--network", "--net"], instead: "use the `network` option" },
  { names: ["--group-add"], instead: "use the `groups` option" },
  { names: ["--cap-drop"], instead: "use the `capDrop` option" },
  { names: ["--device"], instead: "use the `devices` option" },
  { names: ["--cpus"], instead: "use the `cpus` option" },
  {
    names: ["-m", "--memory", "--memory-swap"],
    instead: "use the `memory` option"
  },
  { names: ["--pids-limit"], instead: "use the `pidsLimit` option" },
  {
    names: ["-w", "--workdir"],
    instead: "leave the working directory to Sandcastle (the worktree)"
  },
  { names: ["--name"], instead: "leave the container name to Sandcastle" },
  {
    names: [
      "-d",
      "--detach",
      "-i",
      "--interactive",
      "-t",
      "--tty",
      "-a",
      "--attach",
      "--rm"
    ],
    instead: "leave starting and removing the container to Sandcastle (it runs detached)"
  }
];
var PODMAN_OWNED_RUN_FLAGS = [
  ...DOCKER_OWNED_RUN_FLAGS,
  { names: ["--userns"], instead: "use the `userns` option" },
  {
    names: ["--entrypoint"],
    instead: "leave the entrypoint to Sandcastle (it keeps the container running)"
  }
];

// src/engineEnv.ts
var CLI_KEYS = /* @__PURE__ */ new Set([
  "ALL_PROXY",
  "APPDATA",
  "COMSPEC",
  "DBUS_SESSION_BUS_ADDRESS",
  "GODEBUG",
  "GOGC",
  "GOMAXPROCS",
  "GOMEMLIMIT",
  "GOTRACEBACK",
  "HOME",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "LOCALAPPDATA",
  "LOGNAME",
  "NO_PROXY",
  "PATH",
  "PATHEXT",
  "PROGRAMDATA",
  "REGISTRY_AUTH_FILE",
  "SHELL",
  "SSH_AUTH_SOCK",
  "SSL_CERT_DIR",
  "SSL_CERT_FILE",
  "STORAGE_DRIVER",
  "STORAGE_OPTS",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "TMPDIR",
  "USER",
  "USERPROFILE",
  "WINDIR"
]);
var CLI_KEY_PREFIXES = [
  "BUILDAH_",
  "BUILDKIT_",
  "BUILDX_",
  "CONTAINER_",
  "CONTAINERS_",
  "DOCKER_",
  "DYLD_",
  "LD_",
  "PODMAN_",
  "XDG_",
  "_CONTAINERS_"
];
var isCliKey = (key) => {
  const upper = key.toUpperCase();
  return CLI_KEYS.has(upper) || CLI_KEY_PREFIXES.some((prefix) => upper.startsWith(prefix));
};
var engineEnv = (env, host = process.env, platform = process.platform) => {
  const caseInsensitive = platform === "win32";
  const fold = (key) => caseInsensitive ? key.toUpperCase() : key;
  const hostValues = new Map(
    Object.entries(host).map(([key, value]) => [fold(key), value])
  );
  const hostValue = (key) => hostValues.get(fold(key));
  const carried = /* @__PURE__ */ new Map();
  const flags = Object.entries(env).flatMap(([key, value]) => {
    const inline = ["-e", `${key}=${value}`];
    if (value === "" || key.includes("=") || carried.has(fold(key))) {
      return inline;
    }
    if (isCliKey(key) && hostValue(key) !== value) {
      return inline;
    }
    carried.set(fold(key), [key, value]);
    return ["-e", key];
  });
  const childEnv = {
    ...Object.fromEntries(
      Object.entries(host).filter(([key]) => !carried.has(fold(key)))
    ),
    ...Object.fromEntries(carried.values())
  };
  return { flags, childEnv };
};

// src/sandboxes/containerWatcher.ts
var SH_WATCHER = [
  "pid=",
  "while read -r word arg; do",
  '  case "$word" in',
  "    released) exit 0 ;;",
  "    wait) pid=$arg ;;",
  "    ran) pid= ;;",
  "  esac",
  "done",
  'if [ -n "$pid" ]; then',
  "  i=0",
  '  while kill -0 "$pid" 2>/dev/null && [ "$i" -lt 300 ]; do sleep 0.2; i=$((i + 1)); done',
  "fi",
  '"$@" >/dev/null 2>&1 &',
  "rm=$!",
  "i=0",
  'while kill -0 "$rm" 2>/dev/null && [ "$i" -lt 150 ]; do sleep 0.2; i=$((i + 1)); done',
  'kill -9 "$rm" 2>/dev/null',
  "exit 0"
].join("\n");
var SAVED_NODE_OPTIONS = "SANDCASTLE_WATCHER_NODE_OPTIONS";
var NODE_WATCHER = `
const { spawnSync } = require("node:child_process");
const [command, ...args] = process.argv.slice(1);
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.${SAVED_NODE_OPTIONS};
if (process.env.${SAVED_NODE_OPTIONS}) env.NODE_OPTIONS = process.env.${SAVED_NODE_OPTIONS};
let pid = 0;
let rest = "";
const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
const remove = () => {
  const until = Date.now() + 60000;
  const go = () => {
    if (pid !== 0 && alive(pid) && Date.now() < until) { setTimeout(go, 200); return; }
    spawnSync(command, args, { env, stdio: "ignore", windowsHide: true, timeout: 30000, killSignal: "SIGKILL" });
    process.exit(0);
  };
  go();
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  rest += chunk;
  const lines = rest.split("\\n");
  rest = lines.pop();
  for (const line of lines.map((l) => l.trim())) {
    if (line === "released") process.exit(0);
    if (line.startsWith("wait ")) pid = Number(line.slice(5)) || 0;
    if (line === "ran") pid = 0;
  }
});
process.stdin.on("end", remove);
process.stdin.on("error", remove);
`;
var nodeWatcherEnv = () => {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (key.toUpperCase() === "NODE_OPTIONS") {
      env[SAVED_NODE_OPTIONS] = value;
    } else {
      env[key] = value;
    }
  }
  env["ELECTRON_RUN_AS_NODE"] = "1";
  return env;
};
var assertNodeRuntime = () => {
  const { versions } = process;
  if ("deno" in versions || "bun" in versions) {
    throw new Error(
      "docker() and podman() need Node on Windows: they run a watcher with process.execPath that removes the container if this process dies."
    );
  }
};
var watcherCommand = (platform, removal) => {
  if (platform !== "win32") {
    return { file: "sh", args: ["-c", SH_WATCHER, "sh", ...removal] };
  }
  assertNodeRuntime();
  return {
    file: process.execPath,
    args: ["-e", NODE_WATCHER, ...removal],
    env: nodeWatcherEnv()
  };
};
var unrefPipe = (stream) => {
  if (stream instanceof Socket) {
    stream.unref();
  }
};
var tell = (watcher, line, end = false) => {
  const { stdin } = watcher;
  if (stdin === null || stdin.destroyed || stdin.writableEnded) {
    return;
  }
  if (end) {
    stdin.end(`${line}
`);
  } else {
    stdin.write(`${line}
`);
  }
};
var startContainerWatcher = async (removal, platform = process.platform) => {
  const { file, args, env } = watcherCommand(platform, removal);
  const watcher = spawn(file, args, {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
    windowsHide: true,
    ...env === void 0 ? {} : { env }
  });
  watcher.stdin.on("error", () => void 0);
  try {
    await once(watcher, "spawn");
  } catch (error) {
    throw new Error(
      `Couldn't start the watcher that removes the container if this process dies (${file}): ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
  watcher.on("error", () => void 0);
  watcher.unref();
  unrefPipe(watcher.stdin);
  return {
    running: (pid) => {
      if (pid !== void 0) {
        tell(watcher, `wait ${String(pid)}`);
      }
    },
    ran: () => {
      tell(watcher, "ran");
    },
    removeNow: () => {
      watcher.stdin.end();
    },
    release: () => {
      tell(watcher, "released", true);
    }
  };
};
var removalOf = ({ engine, name }) => engine === "podman" ? ["podman", "rm", "-f", "--time", "0", name] : ["docker", "rm", "-f", name];
var runWatchedContainer = async (run) => {
  const watcher = await startContainerWatcher(removalOf(run));
  const { flags, childEnv } = engineEnv(run.env);
  const cli = spawn(
    run.engine,
    ["run", "-d", "--name", run.name, ...run.args(flags)],
    {
      env: childEnv,
      stdio: ["ignore", "ignore", "pipe"],
      // Out of this process's group (and, on Windows, its job), so a Ctrl+C
      // or this process's death doesn't cut `run` off halfway: the daemon
      // could still make the container, after the watcher has looked. The
      // watcher waits for this CLI instead.
      detached: true,
      windowsHide: true
    }
  );
  watcher.running(cli.pid);
  let stderr = "";
  cli.stderr.setEncoding("utf8");
  cli.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  try {
    const closed = await once(cli, "close");
    const code = closed.at(0);
    if (code !== 0) {
      throw new Error(stderr.trim() || `exited with code ${String(code)}`);
    }
  } catch (error) {
    watcher.removeNow();
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${run.engine} run failed: ${reason}`, { cause: error });
  }
  watcher.ran();
  return { release: watcher.release, removeNow: watcher.removeNow };
};

// src/sandboxes/engineExitStatus.ts
var SENTINEL = "__SANDCASTLE_EXIT_STATUS=";
var WRAPPER = [
  '__sandcastle_cmd=$1; shift; (eval "unset __sandcastle_cmd',
  "$__sandcastle_cmd",
  `"); __sandcastle_status=$?; printf '\\n${SENTINEL}%s\\n' "$__sandcastle_status" >&2; exit "$__sandcastle_status"`
].join("\n");
var shellArgsReportingExit = (command) => [
  "sh",
  "-c",
  WRAPPER,
  "sh",
  command
];
var SENTINEL_LINE = new RegExp(`\\n${SENTINEL}(\\d+)\\n$`, "u");
var resolveEngineExit = (stderr, cliCode) => {
  const match = SENTINEL_LINE.exec(stderr);
  if (match !== null) {
    return {
      stderr: stderr.slice(0, match.index),
      exitCode: Number(match[1])
    };
  }
  return { stderr, exitCode: cliCode === null || cliCode === 0 ? 1 : cliCode };
};
var collectEngineExec = (proc, {
  onLine,
  maxOutputTailChars
}, done) => {
  const maxChars = onLine === void 0 ? Number.POSITIVE_INFINITY : maxOutputTailChars;
  const stderr = new BoundedTail(maxChars, "");
  proc.stderr.on("data", (chunk) => {
    stderr.push(chunk.toString());
  });
  const stdout = new BoundedTail(maxChars, onLine === void 0 ? "" : "\n");
  if (onLine === void 0) {
    proc.stdout.on("data", (chunk) => {
      stdout.push(chunk.toString());
    });
  } else {
    forEachLine(proc.stdout, (line) => {
      stdout.push(line);
      onLine(line);
    });
  }
  proc.on("close", (code) => {
    done({
      stdout: stdout.toString(),
      ...resolveEngineExit(stderr.toString(), code)
    });
  });
};

// src/sandboxes/engineExec.ts
var runEngineExec = async ({ engine, containerName, maxOutputTailChars }, command, opts) => {
  const args = ["exec"];
  if (opts.sudo === true) {
    args.push("--user", "0:0");
  }
  if (opts.stdin !== void 0) {
    args.push("-i");
  }
  if (opts.cwd !== void 0 && opts.cwd !== "") {
    args.push("-w", opts.cwd);
  }
  for (const [name, value] of Object.entries(opts.env ?? {})) {
    args.push("-e", `${name}=${value}`);
  }
  args.push(containerName, ...shellArgsReportingExit(command));
  return new Promise((resolve, reject) => {
    const { stdin } = opts;
    const proc = stdin === void 0 ? spawn(engine, args, { stdio: ["ignore", "pipe", "pipe"] }) : spawn(engine, args, { stdio: ["pipe", "pipe", "pipe"] });
    const fail = (error) => {
      reject(new Error(`${engine} exec failed: ${error.message}`));
    };
    proc.on("error", fail);
    if (stdin !== void 0 && proc.stdin !== null) {
      endStdin(proc.stdin, stdin, fail);
    }
    collectEngineExec(
      proc,
      { onLine: opts.onLine, maxOutputTailChars },
      resolve
    );
  });
};
var engineExec = (container) => async (command, opts) => abortableInSandbox(command, opts ?? {}, {
  start: async (marked, env) => runEngineExec(container, marked, { ...opts, env }),
  run: async (script, { sudo }) => runEngineExec(container, script, { sudo })
});
var runEngine = promisify(
  (engine, args, done) => {
    execFile(engine, args, (error, stdout, stderr) => {
      done(null, { error, stdout, stderr });
    });
  }
);
var ENGINE_NAMES = { docker: "Docker", podman: "Podman" };
var NO_SUCH_IMAGE = /no such image|image not known/iu;
var engineNotInstalled = (engine, error) => error.code === "ENOENT" ? new Error(
  `Can't run '${engine}': it isn't installed, or isn't on PATH. Install ${ENGINE_NAMES[engine]}, or add it to PATH, and try again.`
) : void 0;
var inspectError = async ({ engine, imageName, notBuilt }, error, stderr) => {
  const notInstalled = engineNotInstalled(engine, error);
  if (notInstalled !== void 0) {
    return notInstalled;
  }
  if (NO_SUCH_IMAGE.test(stderr)) {
    return new Error(notBuilt);
  }
  const reason = `'${engine} image inspect ${imageName}' failed: ${stderr.trim() || error.message}`;
  const version = await runEngine(engine, ["version"]);
  if (version.error === null) {
    return new Error(reason);
  }
  const name = ENGINE_NAMES[engine];
  return new Error(
    `Can't reach the ${name} engine, so can't check for image '${imageName}'. Is ${name} running? ${reason}`
  );
};
var inspectImage = async (image) => {
  const { error, stdout, stderr } = await runEngine(image.engine, [
    "image",
    "inspect",
    image.imageName,
    "--format",
    image.format
  ]);
  if (error !== null) {
    throw await inspectError(image, error, stderr);
  }
  return stdout;
};

export { DOCKER_OWNED_RUN_FLAGS, PODMAN_OWNED_RUN_FLAGS, checkedRunArgs, engineExec, engineNotInstalled, inspectImage, runWatchedContainer };
//# sourceMappingURL=chunk-MWQMFC2E.js.map
//# sourceMappingURL=chunk-MWQMFC2E.js.map