import { createRequire } from 'node:module';
import { CopyError, ExecError, WorktreeError } from './chunk-ZCTHPWMG.js';
import { Effect_exports } from './chunk-ZFRZMFKI.js';
import { statSync, rm, existsSync } from 'fs';
import { join, dirname, isAbsolute, resolve } from 'path';
import { tmpdir, homedir } from 'os';
import { mkdtemp, writeFile } from 'fs/promises';

createRequire(import.meta.url);

// src/windowsPathKey.ts
var windowsPathKey = (p) => p.replaceAll(/\\|[^\\]/gu, (char) => {
  if (char === "\\") {
    return "/";
  }
  const lower = char.toLowerCase();
  return lower.length === char.length ? lower : char;
});

// src/gitMountOverride.ts
var PARENT_GIT_SANDBOX_DIR = "/.sandcastle-parent-git";
var parseGitdirPath = (gitdirPath) => {
  const normalized = gitdirPath.replaceAll("\\", "/").replace(/\/+$/u, "");
  const segments = normalized.split("/");
  const worktreeName = segments.pop() ?? "";
  segments.pop();
  const parentGitDir = segments.join("/");
  return { worktreeName, parentGitDir };
};
var readWorktreeGitdir = (gitEntryPath, fileAccess) => Effect_exports.gen(function* () {
  const { readFile, statFile } = fileAccess;
  const gitEntryType = yield* Effect_exports.tryPromise({
    try: () => statFile(gitEntryPath),
    catch: () => null
  }).pipe(Effect_exports.catchAll(() => Effect_exports.succeed(null)));
  if (gitEntryType === null || gitEntryType === "directory") {
    return void 0;
  }
  const content = yield* Effect_exports.tryPromise({
    try: () => readFile(gitEntryPath),
    catch: () => null
  }).pipe(
    Effect_exports.map((s) => s.trim()),
    Effect_exports.catchAll(() => Effect_exports.succeed(null))
  );
  if (content === null) {
    return void 0;
  }
  return /^gitdir:\s*(?<gitdir>.+)$/u.exec(content)?.groups?.gitdir;
});
var writeGitOverride = (correctedGitdir) => Effect_exports.gen(function* () {
  const tempDir = yield* Effect_exports.tryPromise({
    try: () => mkdtemp(join(tmpdir(), "sandcastle-git-")),
    catch: (e) => new WorktreeError({
      message: `Failed to create temp dir for git override: ${e instanceof Error ? e.message : String(e)}`
    })
  });
  const tempGitFile = join(tempDir, "git-override");
  yield* Effect_exports.tryPromise({
    try: () => writeFile(tempGitFile, `gitdir: ${correctedGitdir}
`),
    catch: (e) => new WorktreeError({
      message: `Failed to write git override file: ${e instanceof Error ? e.message : String(e)}`
    })
  }).pipe(
    Effect_exports.tapError(
      () => removeMountTempDirs([
        { hostPath: tempGitFile, sandboxPath: "", tempDir }
      ])
    )
  );
  return { hostPath: tempGitFile, tempDir };
});
var overlayGitMounts = (gitMounts, paths) => {
  const parentGitDirKey = windowsPathKey(paths.parentGitDir);
  const gitFileKey = windowsPathKey(paths.gitEntryPath);
  const correctedMounts = [];
  let replacedGitFile = false;
  for (const m of gitMounts) {
    const hostPathKey = windowsPathKey(m.hostPath);
    if (hostPathKey === parentGitDirKey) {
      correctedMounts.push({ ...m, sandboxPath: PARENT_GIT_SANDBOX_DIR });
    } else if (hostPathKey === gitFileKey) {
      correctedMounts.push({ ...m, ...paths.overrideMount });
      replacedGitFile = true;
    } else {
      correctedMounts.push(m);
    }
  }
  if (!replacedGitFile) {
    correctedMounts.push(paths.overrideMount);
  }
  return correctedMounts;
};
var removeMountTempDirs = (mounts) => Effect_exports.forEach(
  mounts.flatMap((m) => m.tempDir === void 0 ? [] : [m.tempDir]),
  (dir) => (
    // A dir that can't be removed is left behind; nothing depends on it.
    Effect_exports.async((resume) => {
      rm(dir, { recursive: true, force: true }, (error) => {
        resume(Effect_exports.succeed(error));
      });
    })
  ),
  { discard: true }
);

// src/sandboxService.ts
var getCopyIn = (handle) => {
  if ("copyIn" in handle) {
    return (hostPath, sandboxPath) => Effect_exports.tryPromise({
      try: () => handle.copyIn(hostPath, sandboxPath),
      catch: (e) => new CopyError({
        message: `copyIn failed: ${e instanceof Error ? e.message : String(e)}`
      })
    });
  }
  if ("copyFileIn" in handle) {
    return (hostPath, sandboxPath) => Effect_exports.tryPromise({
      try: () => handle.copyFileIn(hostPath, sandboxPath),
      catch: (e) => new CopyError({
        message: `copyFileIn failed: ${e instanceof Error ? e.message : String(e)}`
      })
    });
  }
  return () => Effect_exports.fail(
    new CopyError({
      message: "copyIn is not supported for this sandbox provider"
    })
  );
};
var makeSandboxFromHandle = (handle) => ({
  exec: (command, options) => Effect_exports.tryPromise({
    try: () => handle.exec(command, options),
    catch: (e) => new ExecError({
      command,
      message: `exec failed: ${e instanceof Error ? e.message : String(e)}`
    })
  }),
  copyIn: getCopyIn(handle),
  copyFileOut: "copyFileOut" in handle ? (sandboxPath, hostPath) => Effect_exports.tryPromise({
    try: () => handle.copyFileOut(sandboxPath, hostPath),
    catch: (e) => new CopyError({
      message: `copyFileOut failed: ${e instanceof Error ? e.message : String(e)}`
    })
  }) : () => Effect_exports.fail(
    new CopyError({
      message: "copyFileOut is not supported for this sandbox provider"
    })
  )
});
var SANDBOX_REPO_DIR = "/home/agent/workspace";

// src/mountPaths.ts
var expandTilde = (p, homeDirPath) => {
  const home = homeDirPath ?? homedir();
  if (p === "~") {
    return home;
  }
  if (p.startsWith("~/") || p.startsWith("~\\")) {
    return `${home}/${p.slice(2)}`;
  }
  return p;
};
var resolveHostPath = (hostPath) => {
  const expanded = expandTilde(hostPath);
  return isAbsolute(expanded) ? expanded : resolve(process.cwd(), expanded);
};
var resolveSandboxPath = (sandboxPath, sandboxHomedir) => {
  const hasTilde = sandboxPath === "~" || sandboxPath.startsWith("~/") || sandboxPath.startsWith("~\\");
  if (hasTilde && sandboxHomedir === void 0) {
    throw new Error(
      `sandboxPath "${sandboxPath}" contains a tilde but the provider has no sandboxHomedir set`
    );
  }
  const expanded = hasTilde ? expandTilde(sandboxPath, sandboxHomedir) : sandboxPath;
  return isAbsolute(expanded) ? expanded : resolve(SANDBOX_REPO_DIR, expanded);
};

// src/mountUtils.ts
var defaultImageName = (repoDir) => {
  const dirName = repoDir.replace(/[\\/]+$/u, "").split(/[\\/]/u).pop() ?? "local";
  const sanitized = dirName.toLowerCase().replaceAll(/[^a-z0-9_.-]/gu, (char) => "-".repeat(char.length));
  return `sandcastle:${sanitized || "local"}`;
};
var resolveUserMounts = (mounts, sandboxHomedir) => mounts.map((m) => {
  const resolvedHostPath = resolveHostPath(m.hostPath);
  if (!existsSync(resolvedHostPath)) {
    throw new Error(
      `Mount hostPath does not exist: ${m.hostPath}${m.hostPath === resolvedHostPath ? "" : ` (resolved to ${resolvedHostPath})`}`
    );
  }
  return {
    hostPath: resolvedHostPath,
    sandboxPath: resolveSandboxPath(m.sandboxPath, sandboxHomedir),
    ...m.readonly === true ? { readonly: true } : {}
  };
});
var normalizeMounts = (mounts, repo, platform = process.platform) => {
  if (platform !== "win32") {
    return mounts;
  }
  const { worktreeHostPath, sandboxRepoDir } = repo;
  const worktreeKey = windowsPathKey(worktreeHostPath);
  return mounts.map((m) => {
    const hostPath = m.hostPath.replaceAll("\\", "/");
    let { sandboxPath } = m;
    if (/^[A-Za-z]:[/\\]/u.test(sandboxPath) || sandboxPath.includes("\\")) {
      const normalizedSandboxPath = sandboxPath.replaceAll("\\", "/");
      const sandboxPathKey = windowsPathKey(normalizedSandboxPath);
      if (sandboxPathKey.startsWith(`${worktreeKey}/`)) {
        const relativeSuffix = normalizedSandboxPath.slice(worktreeKey.length);
        sandboxPath = sandboxRepoDir + relativeSuffix;
      } else if (sandboxPathKey === worktreeKey) {
        sandboxPath = sandboxRepoDir;
      } else {
        sandboxPath = normalizedSandboxPath;
      }
    }
    return { ...m, hostPath, sandboxPath };
  });
};
var patchGitMountsForWindows = (gitMounts, worktreeHostPath, sandboxRepoDir, readFile, statFile, platform = process.platform) => Effect_exports.gen(function* () {
  if (platform !== "win32") {
    return gitMounts;
  }
  const gitEntryPath = join(worktreeHostPath, ".git");
  const gitdirPath = yield* readWorktreeGitdir(gitEntryPath, {
    readFile: readFile ?? defaultReadFile,
    statFile: statFile ?? defaultStatFile
  });
  if (gitdirPath === void 0) {
    return gitMounts;
  }
  const { parentGitDir, worktreeName } = parseGitdirPath(gitdirPath);
  const override = yield* writeGitOverride(
    `${PARENT_GIT_SANDBOX_DIR}/worktrees/${worktreeName}`
  );
  return overlayGitMounts(gitMounts, {
    parentGitDir,
    gitEntryPath,
    overrideMount: {
      ...override,
      sandboxPath: `${sandboxRepoDir}/.git`,
      readonly: true
    }
  });
});
var defaultReadFile = async (p) => {
  const { readFile: rf } = await import('fs/promises');
  return rf(p, "utf8");
};
var defaultStatFile = async (p) => {
  const { stat } = await import('fs/promises');
  const s = await stat(p);
  return s.isDirectory() ? "directory" : "file";
};
var formatVolumeMount = (mount, selinuxLabel) => {
  const base = `${mount.hostPath}:${mount.sandboxPath}`;
  const options = [
    mount.readonly === true ? "ro" : void 0,
    selinuxLabel === false ? void 0 : selinuxLabel
  ].filter((option) => option !== void 0).join(",");
  return options ? `${base}:${options}` : base;
};
var processFileMountParents = (mounts, sandboxHomedir, statFn = statSync) => {
  const parentDirs = /* @__PURE__ */ new Set();
  for (const mount of mounts) {
    let isFile;
    try {
      isFile = statFn(mount.hostPath).isFile();
    } catch {
      continue;
    }
    if (!isFile) {
      continue;
    }
    const parentDir = dirname(mount.sandboxPath);
    if (parentDir === sandboxHomedir) {
      continue;
    }
    if (!parentDir.startsWith(`${sandboxHomedir}/`)) {
      throw new Error(
        `Cannot mount file to '${mount.sandboxPath}': parent directory '${parentDir}' is outside the sandbox home directory ('${sandboxHomedir}'). Mount the parent directory instead, or rebuild the image with '${parentDir}' pre-created.`
      );
    }
    parentDirs.add(parentDir);
  }
  return [...parentDirs];
};

export { SANDBOX_REPO_DIR, defaultImageName, formatVolumeMount, makeSandboxFromHandle, normalizeMounts, patchGitMountsForWindows, processFileMountParents, removeMountTempDirs, resolveUserMounts };
//# sourceMappingURL=chunk-SDHB53HT.js.map
//# sourceMappingURL=chunk-SDHB53HT.js.map