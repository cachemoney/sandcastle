import { createRequire } from 'node:module';
import { resolveUserMounts } from './chunk-XGJKVL5J.js';
import { forEachLine } from './chunk-Z26UMIFH.js';
import { SeatbeltError, FileSystem_exports, CopyError } from './chunk-GU7NJ46V.js';
import { Effect_exports, Config_exports, Option_exports } from './chunk-ZE6M3BKM.js';
import { BoundedTail } from './chunk-6NQPCXSG.js';
import { join, dirname, posix } from 'path';
import { homedir } from 'os';

createRequire(import.meta.url);

// src/bwrapProcess.ts
var INFO_FD = 3;
var WATCH_FD = 4;
var watchedCommand = (command) => [
  "sh",
  "-c",
  `{ read -r _ || :; kill -9 -1; } <&${WATCH_FD} >/dev/null 2>&1 &
exec ${WATCH_FD}<&-
exec sh -c "$1"`,
  "sh",
  command
];
var CHILD_PID = /"child-pid"\s*:\s*(?<pid>\d+)/u;
var parseChildPid = (info) => {
  const pid = CHILD_PID.exec(info)?.groups?.["pid"];
  return pid === void 0 ? void 0 : Number(pid);
};
var nextPollMs = (ms) => ms === void 0 ? 1 : Math.min(ms * 2, 50);
var procStatFile = (pid) => `/proc/${pid}/stat`;
var procChildrenFile = (pid) => `/proc/${pid}/task/${pid}/children`;
var statFields = (stat) => stat.slice(stat.lastIndexOf(")") + 2).split(" ");
var startTimeOf = (stat) => stat === void 0 ? void 0 : statFields(stat)[19];
var isGone = (sandbox, stat) => stat === void 0 || /^[ZX]/u.test(statFields(stat)[0] ?? "") || startTimeOf(stat) !== sandbox.sandboxStart;
var killSandboxProcess = (sandbox, stat) => {
  if (sandbox.sandboxPid !== void 0 && !isGone(sandbox, stat)) {
    try {
      process.kill(sandbox.sandboxPid, "SIGKILL");
    } catch {
    }
  }
  sandbox.proc.kill("SIGKILL");
};
var collectOutput = (proc, onLine, maxTailChars) => {
  const streaming = onLine !== void 0;
  const stdout = streaming ? new BoundedTail(maxTailChars, "\n") : new BoundedTail(Infinity);
  const stderr = new BoundedTail(streaming ? maxTailChars : Infinity);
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
  proc.stderr.on("data", (chunk) => {
    stderr.push(chunk.toString());
  });
  return () => ({ stdout: stdout.toString(), stderr: stderr.toString() });
};
var shellEscape = (s) => `'${s.replaceAll("'", String.raw`'\''`)}'`;
var runCopy = (exec, what, run) => Effect_exports.tryPromise({
  try: () => exec(run.command, run.stdin === void 0 ? {} : { stdin: run.stdin }),
  catch: (e) => new CopyError({ message: `Couldn't copy ${what}: ${String(e)}` })
}).pipe(
  Effect_exports.filterOrFail(
    (result) => result.exitCode === 0,
    (result) => new CopyError({
      message: `Couldn't copy ${what}: ${result.stderr.trim()}`
    })
  ),
  Effect_exports.map((result) => result.stdout)
);
var sandboxCopies = (exec, inSandbox, onHost) => ({
  copyFileIn: (hostPath, sandboxPath) => Effect_exports.gen(function* () {
    const fs = yield* FileSystem_exports.FileSystem;
    const what = `${hostPath} to ${sandboxPath}`;
    const content = yield* fs.readFile(hostPath).pipe(
      Effect_exports.mapError(
        (e) => new CopyError({ message: `Couldn't copy ${what}: ${e.message}` })
      )
    );
    const target = shellEscape(inSandbox(sandboxPath));
    yield* runCopy(exec, what, {
      command: `mkdir -p -- "$(dirname -- ${target})" && base64 -d > ${target}`,
      stdin: Buffer.from(content).toString("base64")
    });
  }).pipe(onHost),
  copyFileOut: (sandboxPath, hostPath) => Effect_exports.gen(function* () {
    const fs = yield* FileSystem_exports.FileSystem;
    const what = `${sandboxPath} to ${hostPath}`;
    const encoded = yield* runCopy(exec, what, {
      command: `base64 < ${shellEscape(inSandbox(sandboxPath))}`
    });
    yield* fs.makeDirectory(dirname(hostPath), { recursive: true }).pipe(
      Effect_exports.zipRight(fs.writeFile(hostPath, Buffer.from(encoded, "base64"))),
      Effect_exports.mapError(
        (e) => new CopyError({ message: `Couldn't copy ${what}: ${e.message}` })
      )
    );
  }).pipe(onHost)
});

// src/seatbeltMktemp.ts
var MKTEMP_SHIM = `#!/bin/sh
# seatbelt()'s mktemp, first on the sandbox's PATH. Apple's mktemp ignores
# TMPDIR and picks the host's per-user temp dir, which the sandbox can't
# write. So when the call names neither a dir (-p, --tmpdir) nor a template,
# add -p "$TMPDIR". Otherwise run it unchanged: -p would move a relative
# template.
[ -n "$TMPDIR" ] || exec /usr/bin/mktemp "$@"
skip= opts=1
for a; do
  if [ -n "$skip" ]; then skip=; continue; fi
  case $opts$a in
    1--) opts= ;;
    1--tmpdir*) exec /usr/bin/mktemp "$@" ;;
    1--*) ;;
    1-?*)
      # A cluster of short options: the first p or t takes the rest of it,
      # or the next argument.
      o=\${a#-}
      o=\${a#-"\${o%%[pt]*}"}
      case $o in
        p*) exec /usr/bin/mktemp "$@" ;;
        t) skip=1 ;;
      esac
      ;;
    *) exec /usr/bin/mktemp "$@" ;;
  esac
done
exec /usr/bin/mktemp -p "$TMPDIR" "$@"
`;

// src/seatbeltPrivateDirs.ts
var movedRoot = (dirs) => join(dirs.closing, "private");
var makeRealTempDir = (prefix) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  return yield* fs.realPath(yield* fs.makeTempDirectory({ prefix }));
});
var removeUnused = (...paths) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  yield* Effect_exports.all(
    paths.map((p) => fs.remove(p, { recursive: true }).pipe(Effect_exports.ignore))
  );
});
var populate = (dirs) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  yield* fs.makeDirectory(dirs.home);
  yield* fs.makeDirectory(dirs.tmp);
  yield* fs.makeDirectory(dirs.bin);
  const mktemp = join(dirs.bin, "mktemp");
  yield* fs.writeFileString(mktemp, MKTEMP_SHIM);
  yield* fs.chmod(mktemp, 493);
});
var makePrivateDirs = Effect_exports.gen(function* () {
  const root = yield* makeRealTempDir("sandcastle-seatbelt-");
  const closing = yield* makeRealTempDir("sandcastle-closing-").pipe(
    Effect_exports.tapError(() => removeUnused(root))
  );
  const dirs = {
    root,
    home: join(root, "home"),
    tmp: join(root, "tmp"),
    bin: join(root, "bin"),
    closing
  };
  yield* populate(dirs).pipe(
    Effect_exports.tapError(() => removeUnused(root, closing))
  );
  return dirs;
}).pipe(
  Effect_exports.mapError(
    (e) => new SeatbeltError({
      message: `Couldn't create the seatbelt() sandbox's private dirs: ${e.message}`
    })
  )
);
var removePrivateDirs = (dirs) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  yield* fs.rename(dirs.root, movedRoot(dirs)).pipe(Effect_exports.ignore);
  yield* fs.remove(dirs.closing, { recursive: true }).pipe(Effect_exports.ignore);
});
var isWithin = (path, root) => root === "/" || path === root || path.startsWith(`${root}/`);
var isWithinAny = (path, roots) => roots.some((root) => isWithin(path, root));
var isHomeOrAncestor = (path, home) => isWithin(home, path);
var normalizeEntry = (entry) => {
  const normalized = posix.normalize(entry);
  return normalized.length > 1 && normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
};
var realPathOf = (fs, path) => Effect_exports.option(fs.realPath(path));
var isInNodeModules = (dir) => dir.split("/").includes("node_modules");
var installRootOf = (fs, file, home) => Effect_exports.gen(function* () {
  const fileDir = posix.dirname(file);
  let dir = fileDir;
  while (isInNodeModules(dir) && !isHomeOrAncestor(dir, home)) {
    const hasPackageJson = yield* fs.exists(posix.join(dir, "package.json")).pipe(Effect_exports.orElseSucceed(() => false));
    if (hasPackageJson) {
      return dir;
    }
    dir = posix.dirname(dir);
  }
  return fileDir;
});
var isRepoRoot = (fs, dir) => fs.exists(posix.join(dir, ".git")).pipe(Effect_exports.orElseSucceed(() => false));
var symlinkTargetsIn = (fs, dir) => Effect_exports.gen(function* () {
  const names = yield* fs.readDirectory(dir).pipe(Effect_exports.orElseSucceed(() => []));
  const targets = yield* Effect_exports.forEach(
    names,
    (name) => Effect_exports.gen(function* () {
      const entry = posix.join(dir, name);
      const link = yield* Effect_exports.option(fs.readLink(entry));
      return Option_exports.isSome(link) ? yield* realPathOf(fs, entry) : Option_exports.none();
    }),
    { concurrency: 32 }
  );
  return targets.flatMap((t) => Option_exports.isSome(t) ? [t.value] : []);
});
var isRefused = (path, rules) => isHomeOrAncestor(path, rules.home) || isWithinAny(path, rules.deniedRoots);
var acceptEntry = (fs, entry, rules) => isRefused(entry, rules) ? Effect_exports.succeed(Option_exports.none()) : realPathOf(fs, entry).pipe(
  Effect_exports.map(Option_exports.filter((real) => !isRefused(real, rules))),
  Effect_exports.map(Option_exports.map((real) => ({ entry, real })))
);
var installRootsIn = (fs, dir, rules) => Effect_exports.gen(function* () {
  const targets = (yield* symlinkTargetsIn(fs, dir)).filter(
    (target) => !isWithin(target, dir) && !isWithinAny(target, rules.coveredRoots)
  );
  const roots = yield* Effect_exports.all(
    targets.map((target) => installRootOf(fs, target, rules.home))
  );
  return yield* Effect_exports.filter(
    roots.filter((root) => !isRefused(root, rules)),
    (root) => Effect_exports.map(isRepoRoot(fs, root), (isRepo) => !isRepo)
  );
});
var outermost = (dirs) => {
  const unique = [...new Set(dirs)];
  return unique.filter(
    (dir) => !unique.some((other) => other !== dir && isWithin(dir, other))
  );
};
var resolveHostPathToolchain = (input) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const rules = { ...input, home: normalizeEntry(input.home) };
  const entries = [
    ...new Set(
      input.path.split(":").filter((entry) => entry.startsWith("/")).map((entry) => normalizeEntry(entry))
    )
  ];
  const accepted = (yield* Effect_exports.all(
    entries.map((entry) => acceptEntry(fs, entry, rules))
  )).flatMap((a) => Option_exports.isSome(a) ? [a.value] : []);
  const uncovered = accepted.filter(
    (a) => !isWithinAny(a.real, rules.coveredRoots)
  );
  const installRoots = yield* Effect_exports.all(
    [...new Set(accepted.map((a) => a.real))].map(
      (dir) => installRootsIn(fs, dir, rules)
    )
  );
  return {
    pathEntries: accepted.map((a) => a.entry),
    readableDirs: outermost([
      ...uncovered.map((a) => a.real),
      ...installRoots.flat()
    ]),
    symlinks: uncovered.filter(
      (a) => a.real !== a.entry && !isWithinAny(a.entry, rules.coveredRoots)
    ).map((a) => ({ path: a.entry, target: a.real }))
  };
});
var toolchainRuns = (toolchain, coveredRoots, command) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const readable = [...coveredRoots, ...toolchain.readableDirs];
  const found = yield* Effect_exports.all(
    toolchain.pathEntries.map(
      (entry) => Effect_exports.gen(function* () {
        const real = yield* realPathOf(fs, posix.join(entry, command));
        if (Option_exports.isNone(real) || !isWithinAny(real.value, readable)) {
          return false;
        }
        const info = yield* Effect_exports.option(fs.stat(real.value));
        return Option_exports.isSome(info) && info.value.type === "File";
      })
    )
  );
  return found.includes(true);
});
var hostPathToolchainRuns = (input, command) => Effect_exports.flatMap(
  resolveHostPathToolchain(input),
  (toolchain) => toolchainRuns(toolchain, input.coveredRoots, command)
);
var inputFromEnv = (roots) => Config_exports.string("PATH").pipe(
  Config_exports.withDefault(""),
  Effect_exports.map((path) => ({ path, home: homedir(), ...roots })),
  Effect_exports.orDie
);
var hostPathToolchainFromEnv = (roots) => Effect_exports.flatMap(inputFromEnv(roots), resolveHostPathToolchain);
var hostPathToolchainRunsFromEnv = (roots, command) => Effect_exports.flatMap(
  inputFromEnv(roots),
  (input) => hostPathToolchainRuns(input, command)
);

// src/identityMounts.ts
var resolveIdentityMounts = (provider, mounts, sandboxHomedir) => resolveUserMounts(mounts, sandboxHomedir).map((resolved, i) => {
  if (resolved.sandboxPath !== resolved.hostPath) {
    const given = mounts[i];
    throw new Error(
      `${provider}() mounts appear at their host path, so sandboxPath must equal hostPath: got hostPath ${given?.hostPath ?? resolved.hostPath} (resolved to ${resolved.hostPath}) and sandboxPath ${given?.sandboxPath ?? resolved.sandboxPath} (resolved to ${resolved.sandboxPath}).`
    );
  }
  return {
    hostPath: resolved.hostPath,
    readonly: resolved.readonly === true
  };
});

export { INFO_FD, collectOutput, hostPathToolchainFromEnv, hostPathToolchainRunsFromEnv, isGone, killSandboxProcess, makePrivateDirs, movedRoot, nextPollMs, parseChildPid, procChildrenFile, procStatFile, removePrivateDirs, resolveIdentityMounts, sandboxCopies, startTimeOf, watchedCommand };
//# sourceMappingURL=chunk-EMDXFTNK.js.map
//# sourceMappingURL=chunk-EMDXFTNK.js.map