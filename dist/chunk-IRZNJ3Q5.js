import { createRequire } from 'node:module';
import { resolveIdentityMounts, hostPathToolchainRunsFromEnv, hostPathToolchainFromEnv } from './chunk-EMDXFTNK.js';
import { NativeSandboxUnavailableError } from './chunk-Z35LLODD.js';
import { FileSystem_exports } from './chunk-GU7NJ46V.js';
import { Effect_exports, Option_exports } from './chunk-ZE6M3BKM.js';
import { execFile, spawnSync } from 'child_process';
import { existsSync } from 'fs';
import { homedir, release } from 'os';
import { posix, join } from 'path';

createRequire(import.meta.url);
var SANDBOX_EXEC = "/usr/bin/sandbox-exec";
var MIN_DARWIN_MAJOR = 23;
var USE_DOCKER = "Use docker() instead.";
var probe = () => {
  if (!existsSync(SANDBOX_EXEC)) {
    return `seatbelt() needs macOS's ${SANDBOX_EXEC}, and it's missing. ${USE_DOCKER}`;
  }
  const result = spawnSync(
    SANDBOX_EXEC,
    ["-p", "(version 1)(allow default)", "--", "/usr/bin/true"],
    { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8", timeout: 3e4 }
  );
  if (result.status === 0) {
    return void 0;
  }
  const stderr = (result.stderr ?? "").trim();
  const reason = stderr === "" ? result.error?.message ?? `exit code ${String(result.status)}` : stderr;
  const nested = /Operation not permitted/iu.test(stderr) ? " This process may already be inside a Seatbelt sandbox, and macOS refuses to nest them." : "";
  return `seatbelt() can't start a sandbox: \`${SANDBOX_EXEC}\` failed: ${reason}.${nested} ${USE_DOCKER}`;
};
var check = () => {
  if (process.platform !== "darwin") {
    return "seatbelt() needs macOS; on Linux or WSL2 use bwrap()";
  }
  const major = Number(release().split(".")[0]);
  if (Number.isFinite(major) && major < MIN_DARWIN_MAJOR) {
    return `seatbelt() needs macOS 14 or later. ${USE_DOCKER}`;
  }
  return probe();
};
var outcome;
var assertSeatbeltUsable = () => {
  outcome ??= { unavailable: check() };
  if (outcome.unavailable !== void 0) {
    throw new NativeSandboxUnavailableError({
      message: outcome.unavailable
    });
  }
};
var XCODE_SELECT_LINK = "/var/db/xcode_select_link";
var XCODE_SELECT = "/usr/bin/xcode-select";
var XCODE_SELECT_TIMEOUT_MS = 5e3;
var hostXcodeSelectPrint = Effect_exports.async(
  (resume) => {
    const { DEVELOPER_DIR: _hostDeveloperDir, ...env } = process.env;
    const child = execFile(
      XCODE_SELECT,
      ["-p"],
      { env, timeout: XCODE_SELECT_TIMEOUT_MS, encoding: "utf8" },
      (error, stdout) => {
        const dir = stdout.trim();
        resume(
          Effect_exports.succeed(
            error === null && dir !== "" ? Option_exports.some(dir) : Option_exports.none()
          )
        );
      }
    );
    return Effect_exports.sync(() => {
      child.kill();
    });
  }
);
var readRootFor = (developerDir) => /^.+\.app\/Contents\/Developer$/u.test(developerDir) ? posix.dirname(developerDir) : developerDir;
var developerDirReadRoot = (fs, envDeveloperDir) => {
  const real = (path) => Effect_exports.option(fs.realPath(path));
  const fromXcodeSelect = hostXcodeSelectPrint.pipe(
    Effect_exports.flatMap(
      (printed) => Option_exports.isSome(printed) ? real(printed.value) : Effect_exports.succeedNone
    )
  );
  const found = envDeveloperDir !== void 0 && envDeveloperDir !== "" ? real(envDeveloperDir) : real(XCODE_SELECT_LINK).pipe(
    Effect_exports.flatMap(
      (link) => Option_exports.isSome(link) ? Effect_exports.succeed(link) : fromXcodeSelect
    )
  );
  return found.pipe(Effect_exports.map(Option_exports.map(readRootFor)));
};
var HOME_DIRS = [
  ".docker",
  ".colima",
  ".orbstack",
  ".lima",
  ".rd",
  // Podman machines, every provider (qemu, applehv, libkrun): their sockets,
  // SSH keys and configs.
  ".local/share/containers/podman/machine",
  ".config/containers/podman/machine"
];
var SOCKETS = [
  "/private/var/run/docker.sock",
  "/private/var/run/com.docker.vmnetd.sock"
];
var DIRS = ["/private/tmp/podman"];
var PATTERNS = ["^/private/var/folders/[^/]+/[^/]+/T/podman(/|$)"];
var containerEngineFilters = (hostHome, ref) => [
  ...SOCKETS.map((socket) => `  (literal ${ref("ENGINE", socket)})`),
  ...[...HOME_DIRS.map((name) => posix.join(hostHome, name)), ...DIRS].map(
    (dir) => `  (subpath ${ref("ENGINE", dir)})`
  ),
  ...PATTERNS.map((pattern) => `  (regex #"${pattern}")`)
].join("\n");

// src/seatbeltMachServices.ts
var NAME = /^[^\s\p{Cc}"\\();*]+\*?$/u;
var checkMachServices = (provider, services) => {
  for (const [kind, names] of [
    ["register", services.register ?? []],
    ["lookup", services.lookup ?? []]
  ]) {
    const bad = names.find((name) => !NAME.test(name));
    if (bad !== void 0) {
      throw new Error(
        `${provider}(): machServices.${kind} has an invalid Mach service name ${JSON.stringify(bad)}. Use a name like "com.example.service", or a prefix like "com.example.*": no quotes, backslashes, parens, semicolons or whitespace, and "*" only at the end, after a non-empty prefix.`
      );
    }
  }
};
var filter = (name) => name.endsWith("*") ? `  (global-name-prefix "${name.slice(0, -1)}")` : `  (global-name "${name}")`;
var allow = (operation, names) => names.length === 0 ? [] : [
  `(allow ${operation}
${[...new Set(names)].map((name) => filter(name)).join("\n")})`
];
var machServiceRules = (services) => {
  const rules = [
    ...allow("mach-register", services?.register ?? []),
    ...allow("mach-lookup", services?.lookup ?? [])
  ];
  return rules.length === 0 ? [] : [
    "; Opt-in (machServices): Mach services the sandbox may register or look up.",
    ...rules
  ];
};

// src/seatbeltOptIn.ts
var NO_IP = [
  '; network "none": no IP traffic, the host loopback included.',
  '(deny network-outbound (remote ip "*:*"))',
  '(deny network-inbound (local ip "*:*"))',
  '(deny network-bind (local ip "*:*"))'
];
var FSEVENTS = [
  "; fsevents: folder watching, which shows names outside the readable paths.",
  '(allow mach-lookup (global-name "com.apple.FSEvents"))'
];
var optInRules = (input) => [
  ...input.network === "none" ? NO_IP : [],
  ...machServiceRules(input.machServices),
  ...input.fsevents === true ? FSEVENTS : []
];

// src/seatbeltProfile.ts
var SYSTEM_READ_ROOTS = [
  "/bin",
  "/sbin",
  "/usr",
  "/System",
  "/Library",
  "/opt",
  "/private/etc",
  "/private/var/db",
  // `/bin/sh` picks the shell it runs from here.
  "/private/var/select"
];
var BASE = String.raw`(version 1)
(deny default)

(allow process-exec)
(allow process-fork)
(allow signal (target same-sandbox))
(allow process-info* (target same-sandbox))

(allow sysctl-read
  (sysctl-name "hw.activecpu")
  (sysctl-name "hw.busfrequency_compat")
  (sysctl-name "hw.byteorder")
  (sysctl-name "hw.cacheconfig")
  (sysctl-name "hw.cachelinesize_compat")
  (sysctl-name "hw.cpufamily")
  (sysctl-name "hw.cpufrequency_compat")
  (sysctl-name "hw.cputype")
  (sysctl-name "hw.l1dcachesize_compat")
  (sysctl-name "hw.l1icachesize_compat")
  (sysctl-name "hw.l2cachesize_compat")
  (sysctl-name "hw.l3cachesize_compat")
  (sysctl-name "hw.logicalcpu_max")
  (sysctl-name "hw.machine")
  (sysctl-name "hw.model")
  (sysctl-name "hw.memsize")
  (sysctl-name "hw.ncpu")
  (sysctl-name "hw.nperflevels")
  (sysctl-name-prefix "hw.optional.arm.")
  (sysctl-name-prefix "hw.optional.armv8_")
  (sysctl-name "hw.packages")
  (sysctl-name "hw.pagesize_compat")
  (sysctl-name "hw.pagesize")
  (sysctl-name "hw.physicalcpu")
  (sysctl-name "hw.physicalcpu_max")
  (sysctl-name "hw.logicalcpu")
  (sysctl-name "hw.cpufrequency")
  (sysctl-name "hw.tbfrequency_compat")
  (sysctl-name "hw.vectorunit")
  (sysctl-name "machdep.cpu.brand_string")
  (sysctl-name "kern.argmax")
  (sysctl-name "kern.hostname")
  (sysctl-name "kern.maxfilesperproc")
  (sysctl-name "kern.maxproc")
  (sysctl-name "kern.osproductversion")
  (sysctl-name "kern.osrelease")
  (sysctl-name "kern.ostype")
  (sysctl-name "kern.osvariant_status")
  (sysctl-name "kern.osversion")
  (sysctl-name "kern.secure_kernel")
  (sysctl-name "kern.sysv.semmns")
  (sysctl-name "kern.usrstack64")
  (sysctl-name "kern.version")
  (sysctl-name "sysctl.proc_cputype")
  (sysctl-name "vm.loadavg")
  (sysctl-name-prefix "hw.perflevel")
  (sysctl-name-prefix "kern.proc.pgrp.")
  (sysctl-name-prefix "kern.proc.pid.")
  (sysctl-name-prefix "net.routetable."))
(allow sysctl-write (sysctl-name "kern.grade_cputype"))

(allow iokit-open (iokit-registry-entry-class "RootDomainUserClient"))
(allow ipc-posix-sem)
(allow ipc-posix-shm-read* (ipc-posix-name "apple.shm.notification_center"))
(allow system-mac-syscall (mac-policy-name "vnguard"))
(allow system-mac-syscall
  (require-all (mac-policy-name "Sandbox") (mac-syscall-number 67)))
(allow system-fsctl (fsctl-command FSIOC_CAS_BSDFLAGS))

(allow mach-lookup
  (global-name "com.apple.system.opendirectoryd.libinfo")
  (global-name "com.apple.system.opendirectoryd.membership")
  (global-name "com.apple.system.DirectoryService.libinfo_v1")
  (global-name "com.apple.system.logger")
  (global-name "com.apple.system.notification_center")
  (global-name "com.apple.bsd.dirhelper")
  (global-name "com.apple.logd")
  (global-name "com.apple.diagnosticd")
  (global-name "com.apple.secinitd")
  (global-name "com.apple.trustd")
  (global-name "com.apple.trustd.agent")
  (global-name "com.apple.SecurityServer")
  (global-name "com.apple.networkd")
  (global-name "com.apple.ocspd")
  (global-name "com.apple.SystemConfiguration.DNSConfiguration")
  (global-name "com.apple.SystemConfiguration.configd")
  (global-name "com.apple.PowerManagement.control"))

; Path lookups: any path's metadata, never its contents.
(allow file-read-metadata)
(allow file-read* (literal "/"))

; Devices and terminals.
(allow pseudo-tty)
(allow file-read* file-write* file-ioctl
  (literal "/dev/null")
  (literal "/dev/zero")
  (literal "/dev/tty")
  (literal "/dev/ptmx")
  (literal "/dev/dtracehelper")
  (regex #"^/dev/ttys[0-9]+$"))
(allow file-read* (literal "/dev/random") (literal "/dev/urandom"))
(allow file-read-data file-write-data (subpath "/dev/fd"))

; Open egress (and host localhost, which the docs say).
(allow network*)
(allow system-socket
  (require-all (socket-domain AF_SYSTEM) (socket-protocol 2)))`;
var isWithin = (path, root) => root === "/" || path === root || path.startsWith(`${root}/`);
var Params = class {
  entries = [];
  /** A `(param "…")` reference for `value`, under a fresh `prefix_n` key. */
  ref(prefix, value) {
    const key = `${prefix}_${String(this.entries.length)}`;
    this.entries.push([key, value]);
    return `(param "${key}")`;
  }
};
var anchoredDirs = (input) => {
  const dirs = new Set(input.writableRoots);
  for (const path of input.protectedPaths) {
    const roots = input.writableRoots.filter((root) => isWithin(path, root));
    let dir = posix.dirname(path);
    while (roots.some((root) => isWithin(dir, root))) {
      dirs.add(dir);
      const parent = posix.dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
  }
  return [...dirs];
};
var allowSubpaths = (operations, refs) => refs.length === 0 ? [] : [
  `(allow ${operations}
${refs.map((r) => `  (subpath ${r})`).join("\n")})`
];
var buildSeatbeltPolicy = (input) => {
  const params = new Params();
  const readable = [...new Set(input.readableRoots)].map(
    (p) => params.ref("READ", p)
  );
  const writable = [...new Set(input.writableRoots)].map(
    (p) => params.ref("WRITE", p)
  );
  const protectedRefs = [...new Set(input.protectedPaths)].map(
    (p) => params.ref("PROTECTED", p)
  );
  const anchors = anchoredDirs(input).map((p) => params.ref("ANCHOR", p));
  const engineFilters = containerEngineFilters(
    input.hostHome,
    (prefix, v) => params.ref(prefix, v)
  );
  const profile = [
    BASE,
    "; Read-only: the system toolchain and the paths given to read.",
    ...allowSubpaths("file-read* file-map-executable", readable),
    "; Read/write: the worktree, the writable git dirs, the private home and temp dir.",
    ...allowSubpaths("file-read* file-write* file-map-executable", writable),
    ...optInRules(input),
    "; No way into a container engine, which would be a way out.",
    `(deny file-read* file-write* network-outbound process-exec
${engineFilters})`,
    '(deny mach-lookup (xpc-service-name-prefix ""))',
    "; Last, so nothing above reopens them: the read-only git control files,",
    "; and the dirs that hold them, which can't be moved aside.",
    ...protectedRefs.map((r) => `(deny file-write* (subpath ${r}))`),
    ...anchors.map(
      (r) => `(deny file-write-unlink (require-all (vnode-type DIRECTORY) (literal ${r})))`
    ),
    "; Writes through read-only descriptors (F_MAKECOMPRESSED, F_TRANSFEREXTENTS).",
    "(deny system-fcntl (fcntl-command 80 110))",
    ""
  ].join("\n");
  return { profile, params: params.entries };
};

// src/seatbeltSandbox.ts
var SANDBOX_HOME = "/home/agent";
var FALLBACK_PATH = "/usr/bin:/bin:/usr/sbin:/sbin";
var isWithin2 = (path, root) => path === root || path.startsWith(`${root}/`);
var providerConfig = (options) => {
  checkMachServices("seatbelt", options.machServices ?? {});
  if (options.fsevents !== void 0 && typeof options.fsevents !== "boolean") {
    throw new TypeError(
      `seatbelt(): fsevents must be a boolean, got ${JSON.stringify(options.fsevents)}`
    );
  }
  return {
    userMounts: seatbeltMounts(options.mounts ?? []),
    network: seatbeltNetwork(options.network),
    machServices: options.machServices,
    fsevents: options.fsevents === true
  };
};
var seatbeltNetwork = (network) => {
  if (network === void 0 || network === "host") {
    return "host";
  }
  if (network === "none") {
    return network;
  }
  throw new TypeError(
    `seatbelt(): network must be "host" or "none", got ${JSON.stringify(network)}`
  );
};
var seatbeltMounts = (mounts) => resolveIdentityMounts("seatbelt", mounts, SANDBOX_HOME);
var realMount = (fs, mount) => Effect_exports.option(fs.realPath(mount.hostPath)).pipe(
  Effect_exports.map(
    Option_exports.map((hostPath) => ({
      hostPath,
      readonly: mount.readonly === true
    }))
  )
);
var sandboxEnv = (userEnv, dirs, pathEntries) => ({
  // Claude Code ignores TMPDIR and writes under CLAUDE_CODE_TMPDIR, or
  // /tmp, which the profile denies. The user's own setting wins.
  CLAUDE_CODE_TMPDIR: dirs.tmp,
  // xcrun (behind /usr/bin/git) caches its lookups in the host's per-user
  // temp dir, not TMPDIR, and prints an error on every call when it can't.
  // `xcrun_db` moves the cache file into the private temp dir.
  xcrun_db: join(dirs.tmp, "xcrun_db"),
  ...userEnv,
  // The private bin dir first, for its mktemp shim.
  PATH: [
    dirs.bin,
    ...pathEntries.length > 0 ? pathEntries : [FALLBACK_PATH]
  ].join(":"),
  HOME: dirs.home,
  TMPDIR: dirs.tmp
});
var SEATBELT_TOOLCHAIN_ROOTS = {
  coveredRoots: SYSTEM_READ_ROOTS,
  deniedRoots: []
};
var seatbeltRunsHostCommand = (command) => hostPathToolchainRunsFromEnv(SEATBELT_TOOLCHAIN_ROOTS, command);
var sandboxSetup = (options, dirs, provider) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const toolchain = yield* hostPathToolchainFromEnv(SEATBELT_TOOLCHAIN_ROOTS);
  const developerDir = yield* developerDirReadRoot(
    fs,
    options.env["DEVELOPER_DIR"]
  );
  const mounts = (yield* Effect_exports.all(
    [...options.mounts, ...provider.userMounts].map((m) => realMount(fs, m))
  )).flatMap((m) => Option_exports.isSome(m) ? [m.value] : []);
  const policy = buildSeatbeltPolicy({
    readableRoots: [
      ...SYSTEM_READ_ROOTS,
      dirs.bin,
      ...Option_exports.toArray(developerDir),
      ...toolchain.readableDirs,
      ...mounts.filter((m) => m.readonly).map((m) => m.hostPath)
    ],
    writableRoots: [
      ...mounts.filter((m) => !m.readonly).map((m) => m.hostPath),
      dirs.home,
      dirs.tmp
    ],
    protectedPaths: [
      ...mounts.filter((m) => m.readonly).map((m) => m.hostPath),
      // Even when a writable mount covers the temp dir: see PrivateDirs.
      dirs.closing
    ],
    hostHome: homedir(),
    network: provider.network,
    machServices: provider.machServices,
    fsevents: provider.fsevents
  });
  return {
    policy,
    env: sandboxEnv(options.env, dirs, toolchain.pathEntries)
  };
});
var sandboxExecArgs = (policy, command) => [
  "-p",
  policy.profile,
  ...policy.params.map(([key, value]) => `-D${key}=${value}`),
  "--",
  "/bin/sh",
  "-c",
  command
];
var toHostPath = (path, dirs, mounts) => {
  const p = posix.normalize(path);
  if (mounts.some((m) => isWithin2(p, m.hostPath))) {
    return p;
  }
  if (isWithin2(p, SANDBOX_HOME)) {
    return join(dirs.home, posix.relative(SANDBOX_HOME, p));
  }
  return p;
};

export { SANDBOX_EXEC, SANDBOX_HOME, assertSeatbeltUsable, providerConfig, sandboxExecArgs, sandboxSetup, seatbeltRunsHostCommand, toHostPath };
//# sourceMappingURL=chunk-IRZNJ3Q5.js.map
//# sourceMappingURL=chunk-IRZNJ3Q5.js.map