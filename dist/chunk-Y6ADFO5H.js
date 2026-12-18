import { createRequire } from 'node:module';
import { hostPathToolchainRunsFromEnv, resolveIdentityMounts, hostPathToolchainFromEnv } from './chunk-EMPATRXF.js';
import { NativeSandboxUnavailableError } from './chunk-KGV5RSZN.js';
import { FileSystem_exports, BwrapError } from './chunk-ZCTHPWMG.js';
import { Effect_exports, Option_exports } from './chunk-ZFRZMFKI.js';
import { spawnSync } from 'child_process';
import { readFileSync } from 'fs';
import { join, posix } from 'path';

createRequire(import.meta.url);
var INSTALL_COMMANDS = [
  { ids: ["debian", "ubuntu"], command: "sudo apt install bubblewrap" },
  {
    ids: ["fedora", "rhel", "centos", "rocky", "almalinux", "amzn"],
    command: "sudo dnf install bubblewrap"
  },
  {
    ids: ["arch", "manjaro", "endeavouros"],
    command: "sudo pacman -S bubblewrap"
  },
  { ids: ["alpine"], command: "sudo apk add bubblewrap" },
  {
    ids: ["opensuse", "suse", "sles", "opensuse-leap", "opensuse-tumbleweed"],
    command: "sudo zypper install bubblewrap"
  }
];
var distroIds = (osRelease) => {
  const field = (name) => {
    const match = new RegExp(`^${name}=(.*)$`, "mu").exec(osRelease);
    return (match?.[1] ?? "").replaceAll(/["']/gu, "").trim();
  };
  return [field("ID"), ...field("ID_LIKE").split(/\s+/u)].map((id) => id.toLowerCase()).filter((id) => id !== "");
};
var readOsRelease = () => {
  for (const file of ["/etc/os-release", "/usr/lib/os-release"]) {
    try {
      return readFileSync(file, "utf8");
    } catch {
    }
  }
  return "";
};
var installCommand = (osRelease) => {
  for (const id of distroIds(osRelease)) {
    const known = INSTALL_COMMANDS.find((entry) => entry.ids.includes(id));
    if (known !== void 0) {
      return known.command;
    }
  }
  return void 0;
};
var notInstalled = () => {
  const command = installCommand(readOsRelease());
  if (command !== void 0) {
    return {
      message: `bwrap() needs Bubblewrap, and \`bwrap\` isn't on PATH. Install it with: ${command}`,
      fixCommand: command
    };
  }
  const list = INSTALL_COMMANDS.map((entry) => `  ${entry.command}`).join("\n");
  return {
    message: `bwrap() needs Bubblewrap, and \`bwrap\` isn't on PATH. Install the \`bubblewrap\` package with your distro's package manager:
${list}`
  };
};
var userNamespacesBlocked = (stderr) => {
  const profile = [
    "abi <abi/4.0>,",
    "include <tunables/global>",
    "profile bwrap %s flags=(unconfined) {",
    "  userns,",
    "}"
  ].join(String.raw`\n`);
  const fixCommand = `printf '${profile}\\n' "$(command -v bwrap)" | sudo tee /etc/apparmor.d/bwrap >/dev/null && sudo apparmor_parser -r /etc/apparmor.d/bwrap`;
  return {
    message: `bwrap() can't start a sandbox: this kernel blocks unprivileged user namespaces (Ubuntu 24.04+ restricts them with AppArmor). Bubblewrap said: ${stderr.trim()}
Fix it by giving bwrap an AppArmor profile that allows user namespaces:
  ${fixCommand}
Or, more bluntly, allow them for every program: sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`,
    fixCommand
  };
};
var probe = () => {
  const result = spawnSync("bwrap", ["--ro-bind", "/", "/", "true"], {
    stdio: ["ignore", "ignore", "pipe"],
    encoding: "utf8",
    timeout: 3e4
  });
  const spawnError = result.error;
  if (spawnError?.code === "ENOENT") {
    return notInstalled();
  }
  if (result.status === 0) {
    return void 0;
  }
  const stderr = result.stderr ?? "";
  if (/namespace|uid map/iu.test(stderr)) {
    return userNamespacesBlocked(stderr);
  }
  const reason = stderr.trim() === "" ? result.error?.message ?? `exit code ${String(result.status)}` : stderr.trim();
  return {
    message: `bwrap() can't start a sandbox: \`bwrap --ro-bind / / true\` failed: ${reason}`
  };
};
var check = () => process.platform === "linux" ? probe() : { message: "bwrap() needs Linux or WSL2; on macOS use seatbelt()" };
var outcome;
var assertBwrapUsable = () => {
  outcome ??= { unavailable: check() };
  if (outcome.unavailable !== void 0) {
    throw new NativeSandboxUnavailableError(outcome.unavailable);
  }
};
var SANDBOX_HOME = "/home/agent";
var SANDBOX_TMP = "/tmp";
var SYSTEM_DIRS = [
  "/usr",
  "/etc",
  "/bin",
  "/sbin",
  "/lib",
  "/lib32",
  "/lib64",
  "/libx32",
  "/opt"
];
var DENIED_ROOTS = ["/mnt", "/run/WSL"];
var BWRAP_TOOLCHAIN_ROOTS = {
  coveredRoots: SYSTEM_DIRS,
  deniedRoots: DENIED_ROOTS
};
var bwrapRunsHostCommand = (command) => hostPathToolchainRunsFromEnv(BWRAP_TOOLCHAIN_ROOTS, command);
var FALLBACK_PATH = "/usr/local/bin:/usr/bin:/bin";
var isWithin = (path, root) => path === root || path.startsWith(`${root}/`);
var systemDirArgs = Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const args = yield* Effect_exports.all(
    SYSTEM_DIRS.map(
      (dir) => Effect_exports.gen(function* () {
        const link = yield* Effect_exports.option(fs.readLink(dir));
        if (Option_exports.isSome(link)) {
          return ["--symlink", link.value, dir];
        }
        const exists = yield* fs.exists(dir).pipe(Effect_exports.orElseSucceed(() => false));
        return exists ? ["--ro-bind", dir, dir] : [];
      })
    )
  );
  return args.flat();
});
var resolvConfArgs = Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const target = yield* Effect_exports.option(fs.realPath("/etc/resolv.conf"));
  return Option_exports.isNone(target) || SYSTEM_DIRS.some((d) => isWithin(target.value, d)) ? [] : ["--ro-bind", target.value, target.value];
});
var mountArgs = (mounts) => mounts.flatMap((m) => [
  `${m.readonly === true ? "--ro-bind" : "--bind"}${m.optional === true ? "-try" : ""}`,
  m.hostPath,
  m.hostPath
]);
var anchorArgs = (mounts) => {
  const writable = mounts.filter((m) => m.readonly !== true);
  const anchors = /* @__PURE__ */ new Map();
  for (const overlay of mounts.filter((m) => m.readonly === true)) {
    const roots = writable.filter(
      (m) => isWithin(overlay.hostPath, m.hostPath)
    );
    const chain = [];
    let dir = posix.dirname(overlay.hostPath);
    while (roots.some((m) => dir !== m.hostPath && isWithin(dir, m.hostPath))) {
      chain.unshift(dir);
      dir = posix.dirname(dir);
    }
    for (const anchor of chain) {
      anchors.set(
        anchor,
        overlay.optional === true && anchors.get(anchor) !== false
      );
    }
  }
  return mountArgs(
    [...anchors].map(([hostPath, optional]) => ({ hostPath, optional }))
  );
};
var bwrapMounts = (mounts) => resolveIdentityMounts("bwrap", mounts, SANDBOX_HOME);
var toolchainArgs = (toolchain) => [
  ...toolchain.readableDirs.flatMap((dir) => ["--ro-bind", dir, dir]),
  ...toolchain.symlinks.flatMap((link) => [
    "--symlink",
    link.target,
    link.path
  ])
];
var envArgs = (env) => Object.entries(env).flatMap(([key, value]) => ["--setenv", key, value]);
var makePrivateDirs = Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const root = yield* fs.makeTempDirectory({ prefix: "sandcastle-bwrap-" });
  const dirs = { root, home: join(root, "home"), tmp: join(root, "tmp") };
  yield* fs.makeDirectory(dirs.home);
  yield* fs.makeDirectory(dirs.tmp);
  return dirs;
}).pipe(
  Effect_exports.mapError(
    (e) => new BwrapError({
      message: `Couldn't create the bwrap() sandbox's private dirs: ${e.message}`
    })
  )
);
var removePrivateDirs = (dirs) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  yield* fs.remove(dirs.root, { recursive: true }).pipe(Effect_exports.orElse(() => Effect_exports.void));
});
var sandboxArgs = (options, dirs, userMounts) => Effect_exports.gen(function* () {
  const toolchain = yield* hostPathToolchainFromEnv(BWRAP_TOOLCHAIN_ROOTS);
  return [
    ...yield* systemDirArgs,
    ...yield* resolvConfArgs,
    "--proc",
    "/proc",
    "--dev",
    "/dev",
    "--tmpfs",
    "/home",
    "--bind",
    dirs.home,
    SANDBOX_HOME,
    "--bind",
    dirs.tmp,
    SANDBOX_TMP,
    ...toolchainArgs(toolchain),
    ...mountArgs(options.mounts),
    ...mountArgs(userMounts),
    ...anchorArgs(options.mounts),
    // The read-only core mounts (the #1261 overlays) again, so no user
    // mount can uncover them.
    ...mountArgs(options.mounts.filter((m) => m.readonly === true)),
    "--clearenv",
    ...envArgs({
      ...options.env,
      PATH: toolchain.pathEntries.length > 0 ? toolchain.pathEntries.join(":") : FALLBACK_PATH,
      HOME: SANDBOX_HOME,
      TMPDIR: SANDBOX_TMP
    }),
    "--unshare-all",
    "--share-net",
    "--die-with-parent",
    "--new-session"
  ];
});

export { SANDBOX_HOME, assertBwrapUsable, bwrapMounts, bwrapRunsHostCommand, makePrivateDirs, removePrivateDirs, sandboxArgs };
//# sourceMappingURL=chunk-Y6ADFO5H.js.map
//# sourceMappingURL=chunk-Y6ADFO5H.js.map