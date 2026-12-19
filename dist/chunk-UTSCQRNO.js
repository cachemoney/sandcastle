import { createRequire } from 'node:module';
import { execHostShell, watchProcessTree } from './chunk-F5H5UOW2.js';
import { isNativeSandboxProvider } from './chunk-Z35LLODD.js';
import { patchGitMountsForWindows, SANDBOX_REPO_DIR, removeMountTempDirs, normalizeMounts, makeSandboxFromHandle } from './chunk-XGJKVL5J.js';
import { registerShutdown } from './chunk-EXYXBRCX.js';
import { FileSystem_exports, WorktreeError, withTimeout, CopyToWorktreeTimeoutError, AgentIdleTimeoutError, AgentError, ContainerStartTimeoutError, SyncInTimeoutError, ExecError, HookTimeoutError, CopyToWorktreeError, SyncError, WorktreeTimeoutError, SyncOutPathError, hostRealpath, HostGitError, CommitCollectionTimeoutError, GitSetupTimeoutError, MergeToHostTimeoutError } from './chunk-GU7NJ46V.js';
import { Effect_exports, Context_exports, Layer_exports, Schema_exports, Console_exports, Exit_exports, Option_exports, DateTime_exports, Duration_exports, Clock_exports, Predicate_exports, Ref_exports, Schedule_exports, Deferred_exports, Runtime_exports } from './chunk-ZE6M3BKM.js';
import { join, dirname, relative, posix, basename, resolve, sep, normalize, win32, isAbsolute, delimiter } from 'path';
import * as clack from '@clack/prompts';
import { styleText } from 'util';
import { randomUUID, randomBytes } from 'crypto';
import { execFile, spawn } from 'child_process';
import { once } from 'events';
import { tmpdir, devNull } from 'os';
import { readFile, lstat, stat as stat$1, readdir as readdir$1, access as access$1, constants, mkdir as mkdir$1, writeFile as writeFile$1, rename, unlink, readlink } from 'fs';
import { stat, mkdir, mkdtemp, rm, access, readdir, writeFile, readFile as readFile$1 } from 'fs/promises';

createRequire(import.meta.url);
var severityToClack = {
  info: clack.log.info,
  success: clack.log.success,
  warn: clack.log.warning,
  error: clack.log.error
};
var terminalStyle = {
  status: (message) => styleText("bold", message),
  summaryTitle: (title) => styleText("bold", title),
  summaryRow: (key, value) => `${styleText("bold", key)}: ${styleText("dim", value)}`,
  toolCall: (text) => styleText("dim", text)
};
var printClackText = (text) => {
  const trimmed = text.replaceAll(/^\n+|\n+$/gu, "");
  if (trimmed.trim().length > 0) {
    clack.log.message(trimmed);
  }
};
var makeTextBuffer = () => {
  let pendingText = "";
  return {
    flush: () => {
      const text = pendingText;
      pendingText = "";
      printClackText(text);
    },
    write: (chunk) => {
      pendingText += chunk;
      const lastNewline = pendingText.lastIndexOf("\n");
      if (lastNewline === -1) {
        return;
      }
      const complete = pendingText.slice(0, lastNewline);
      pendingText = pendingText.slice(lastNewline + 1);
      printClackText(complete);
    }
  };
};
var clackSpinner = (flushText) => (message, effect) => Effect_exports.acquireUseRelease(
  Effect_exports.sync(() => {
    flushText();
    const s = clack.spinner();
    s.start(message);
    return s;
  }),
  () => effect,
  (s, exit) => Effect_exports.sync(() => {
    if (exit._tag === "Success") {
      s.stop(message);
    } else {
      s.stop(`${message} (failed)`);
    }
  })
);
var clackTaskLog = (flushText) => (title, effect) => Effect_exports.acquireUseRelease(
  Effect_exports.sync(() => {
    flushText();
    return clack.taskLog({ title });
  }),
  (log2) => effect((msg) => {
    log2.message(msg);
  }),
  (log2, exit) => Effect_exports.sync(() => {
    if (exit._tag === "Success") {
      log2.success(title, { showLog: true });
    } else {
      log2.error(title, { showLog: true });
    }
  })
);
var makeClackDisplayService = Effect_exports.gen(function* () {
  const text = makeTextBuffer();
  const sync = (f) => Effect_exports.sync(() => {
    text.flush();
    f();
  });
  yield* Effect_exports.addFinalizer(() => Effect_exports.sync(text.flush));
  return {
    intro: (title) => sync(() => {
      clack.intro(styleText("inverse", ` ${title} `));
    }),
    status: (message, severity) => sync(() => {
      severityToClack[severity](terminalStyle.status(message));
    }),
    spinner: clackSpinner(text.flush),
    summary: (title, rows) => sync(() => {
      const lines = Object.entries(rows).map(([key, value]) => terminalStyle.summaryRow(key, value)).join("\n");
      clack.note(lines, terminalStyle.summaryTitle(title));
    }),
    taskLog: clackTaskLog(text.flush),
    text: (message) => sync(() => {
      clack.log.message(message);
    }),
    textChunk: (chunk) => Effect_exports.sync(() => {
      text.write(chunk);
    }),
    toolCall: (name, formattedArgs) => sync(() => {
      clack.log.step(terminalStyle.toolCall(`${name}(${formattedArgs})`));
    })
  };
});

// src/Display.ts
var Display = class extends Context_exports.Tag("@ai-hero/sandcastle/Display")() {
};
var silentDisplayService = (ref) => {
  const record = (entry) => Ref_exports.update(ref, (entries) => [...entries, entry]);
  return {
    intro: (title) => record({ _tag: "intro", title }),
    status: (message, severity) => record({ _tag: "status", message, severity }),
    spinner: (message, effect) => record({ _tag: "spinner", message }).pipe(Effect_exports.andThen(effect)),
    summary: (title, rows) => record({ _tag: "summary", title, rows }),
    taskLog: (title, effect) => {
      const messages = [];
      return Effect_exports.flatMap(
        effect((msg) => {
          messages.push(msg);
        }),
        (result) => Effect_exports.as(
          record({ _tag: "taskLog", title, messages: [...messages] }),
          result
        )
      );
    },
    text: (message) => record({ _tag: "text", message }),
    textChunk: (chunk) => record({ _tag: "textChunk", message: chunk }),
    toolCall: (name, formattedArgs) => record({ _tag: "toolCall", name, formattedArgs })
  };
};
var SilentDisplay = {
  layer: (ref) => Layer_exports.succeed(Display, silentDisplayService(ref))
};
var makeLogWriter = (fs, filePath) => {
  let midLine = false;
  return {
    appendToLog: (line) => Effect_exports.suspend(() => {
      const prefix = midLine ? "\n" : "";
      midLine = false;
      return fs.writeFileString(filePath, `${prefix}${line}
`, { flag: "a" }).pipe(Effect_exports.ignore);
    }),
    appendRaw: (chunk) => Effect_exports.suspend(() => {
      if (chunk.length === 0) {
        return Effect_exports.void;
      }
      midLine = !chunk.endsWith("\n");
      return fs.writeFileString(filePath, chunk, { flag: "a" }).pipe(Effect_exports.ignore);
    })
  };
};
var elapsedSince = (start) => Clock_exports.currentTimeMillis.pipe(
  Effect_exports.map((now) => ((now - start) / 1e3).toFixed(1))
);
var fileDisplayService = ({
  appendToLog,
  appendRaw
}) => ({
  intro: () => Effect_exports.void,
  status: (message, _severity) => appendToLog(message.replace(/^\[[^\]]+\] /u, "")),
  spinner: (message, effect) => Effect_exports.gen(function* () {
    yield* appendToLog(`${message}...`);
    const start = yield* Clock_exports.currentTimeMillis;
    const result = yield* effect;
    const elapsed = yield* elapsedSince(start);
    yield* appendToLog(`${message} done (${elapsed}s)`);
    return result;
  }),
  summary: (title, rows) => {
    const lines = Object.entries(rows).map(([key, value]) => `  ${key}: ${value}`).join("\n");
    return appendToLog(`${title}
${lines}`);
  },
  taskLog: (title, effect) => Effect_exports.gen(function* () {
    yield* appendToLog(title);
    const start = yield* Clock_exports.currentTimeMillis;
    const messages = [];
    const result = yield* effect((msg) => {
      messages.push(msg);
    });
    const elapsed = yield* elapsedSince(start);
    for (const msg of messages) {
      yield* appendToLog(`  ${msg}`);
    }
    yield* appendToLog(`${title} done (${elapsed}s)`);
    return result;
  }),
  text: (message) => appendToLog(message),
  textChunk: (chunk) => appendRaw(chunk),
  toolCall: (name, formattedArgs) => appendToLog(`${name}(${formattedArgs})`)
});
var FileDisplay = {
  layer: (filePath) => Layer_exports.effect(
    Display,
    Effect_exports.gen(function* () {
      const fs = yield* FileSystem_exports.FileSystem;
      yield* fs.makeDirectory(dirname(filePath), { recursive: true }).pipe(Effect_exports.orDie);
      const delimiter2 = `
--- Run started: ${DateTime_exports.formatIso(yield* DateTime_exports.now)} ---
`;
      yield* fs.writeFileString(filePath, delimiter2, { flag: "a" }).pipe(Effect_exports.orDie);
      return fileDisplayService(makeLogWriter(fs, filePath));
    })
  )
};
var ClackDisplay = {
  layer: Layer_exports.scoped(Display, makeClackDisplayService)
};

// src/ErrorHandler.ts
var formatErrorMessage = (error) => {
  switch (error._tag) {
    case "ExecError": {
      return `Command failed in sandbox (${error.command}): ${error.message}`;
    }
    case "ExecHostError": {
      return `Command failed on host (${error.command}): ${error.message}`;
    }
    case "CopyError": {
      return `File copy failed: ${error.message}`;
    }
    case "DockerError": {
      return `Docker operation failed: ${error.message}. Is Docker running?`;
    }
    case "PodmanError": {
      return `Podman operation failed: ${error.message}. Is Podman running?`;
    }
    case "SyncError": {
      return `Git sync failed: ${error.message}`;
    }
    case "WorktreeError": {
      return `Git worktree operation failed: ${error.message}`;
    }
    case "PromptError": {
      return `Failed to resolve prompt: ${error.message}`;
    }
    case "AgentError": {
      return `Agent invocation failed: ${error.message}`;
    }
    case "ConfigDirError":
    case "InitError":
    case "AgentIdleTimeoutError":
    case "WorktreeTimeoutError":
    case "ContainerStartTimeoutError":
    case "CopyToWorktreeTimeoutError":
    case "CopyToWorktreeError":
    case "SyncInTimeoutError":
    case "HookTimeoutError":
    case "GitSetupTimeoutError":
    case "PromptExpansionTimeoutError":
    case "CommitCollectionTimeoutError":
    case "MergeToHostTimeoutError":
    case "SessionCaptureError":
    case "SyncOutPathError":
    case "CwdError":
    case "ImageNotFoundError": {
      return error.message;
    }
  }
};
var showErrorAndExit = (error) => Effect_exports.gen(function* () {
  const d = yield* Display;
  yield* d.status(formatErrorMessage(error), "error");
  return yield* Effect_exports.sync(() => process.exit(1));
});
var sandboxErrorTags = {
  ExecError: true,
  ExecHostError: true,
  CopyError: true,
  DockerError: true,
  PodmanError: true,
  SyncError: true,
  SyncOutPathError: true,
  WorktreeError: true,
  PromptError: true,
  AgentError: true,
  ConfigDirError: true,
  InitError: true,
  AgentIdleTimeoutError: true,
  WorktreeTimeoutError: true,
  ContainerStartTimeoutError: true,
  CopyToWorktreeTimeoutError: true,
  CopyToWorktreeError: true,
  SyncInTimeoutError: true,
  HookTimeoutError: true,
  GitSetupTimeoutError: true,
  PromptExpansionTimeoutError: true,
  CommitCollectionTimeoutError: true,
  MergeToHostTimeoutError: true,
  SessionCaptureError: true,
  CwdError: true,
  ImageNotFoundError: true
};
var isSandboxError = (error) => Predicate_exports.hasProperty(error, "_tag") && typeof error._tag === "string" && Object.hasOwn(sandboxErrorTags, error._tag);
var withFriendlyErrors = (effect) => Effect_exports.catchIf(
  effect,
  (error) => isSandboxError(error),
  (error) => showErrorAndExit(error)
);

// src/hostGitEntries.ts
var TRUSTED_SCOPES = /* @__PURE__ */ new Set([
  "system",
  "global",
  "command"
]);
var isTrusted = (entry) => TRUSTED_SCOPES.has(entry.scope);
var lastTrustedValue = (entries, keys) => {
  const trusted = entries.filter((e) => isTrusted(e) && keys.includes(e.key));
  const last = trusted.at(-1);
  return last === void 0 ? void 0 : last.value ?? "true";
};
var keyAndValue = (entry) => {
  const newline = entry.indexOf("\n");
  return newline === -1 ? { key: entry, value: void 0 } : { key: entry.slice(0, newline), value: entry.slice(newline + 1) };
};
var parseConfigList = (output) => {
  const fields = output.split("\0");
  const entries = [];
  for (let i = 0; i + 2 < fields.length; i += 3) {
    entries.push({
      scope: fields[i] ?? "",
      origin: fields[i + 1] ?? "",
      ...keyAndValue(fields[i + 2] ?? "")
    });
  }
  return entries;
};
var parseFileConfigList = (output, file, scope) => output.split("\0").filter((entry) => entry !== "").map((entry) => {
  const { key, value } = keyAndValue(entry);
  return { scope, origin: `file:${file}`, key, value };
});

// src/hostGitHooks.ts
var hookKeyParts = (key) => {
  const last = key.lastIndexOf(".");
  return key.startsWith("hook.") && last > "hook.".length ? { name: key.slice("hook.".length, last), variable: key.slice(last + 1) } : void 0;
};
var RUNNING_HOOK_VARIABLES = /* @__PURE__ */ new Set([
  "command",
  "event",
  "parallel"
]);
var overridesForHook = (entries, name, repoVariables) => {
  const key = (variable) => `hook.${name}.${variable}`;
  const enabled = lastTrustedValue(entries, [key("enabled")]);
  const command = lastTrustedValue(entries, [key("command")]);
  if (command !== void 0) {
    const events = entries.filter((e) => isTrusted(e) && e.key === key("event")).map((e) => [key("event"), e.value ?? ""]);
    return [
      [key("command"), command],
      // An empty event clears the list; then the user's events, in order.
      [key("event"), ""],
      ...events,
      [key("enabled"), enabled ?? "true"]
    ];
  }
  if ([...repoVariables].some((v) => RUNNING_HOOK_VARIABLES.has(v))) {
    return [[key("enabled"), "false"]];
  }
  return enabled === void 0 ? [] : [[key("enabled"), enabled]];
};
var hookOverrides = (entries) => {
  const repoVariables = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const parts = isTrusted(entry) ? void 0 : hookKeyParts(entry.key);
    if (parts !== void 0) {
      const variables = repoVariables.get(parts.name) ?? /* @__PURE__ */ new Set();
      variables.add(parts.variable);
      repoVariables.set(parts.name, variables);
    }
  }
  return [...repoVariables].flatMap(
    ([name, variables]) => overridesForHook(entries, name, variables)
  );
};

// src/hostGitConfig.ts
var PINNED_GROUPS = [
  [["core.fsmonitor"], "false"],
  [["core.hookspath"], devNull],
  [["core.pager"], "cat"],
  [["core.editor"], "true"],
  [["sequence.editor"], "true"],
  [["diff.external"], ""],
  [["gpg.program", "gpg.openpgp.program"], "gpg"],
  [["gpg.x509.program"], "gpgsm"],
  [["gpg.ssh.program"], "ssh-keygen"],
  [["protocol.ext.allow"], "never"],
  [["submodule.recurse"], "false"],
  [["fetch.recursesubmodules"], "false"],
  // Not a program, but the repository mustn't choose which file git sends
  // or writes (and see REPO_SET_KEYS, NAMED_KEYS).
  [["http.savecookies"], "false"]
];
var FORCED_KEYS = [
  ["maintenance.auto", "false"],
  ["gc.auto", "0"],
  ["gc.autopacklimit", "0"]
];
var REPO_SET_KEYS = /* @__PURE__ */ new Map([
  ["core.sshcommand", "ssh"],
  ["core.askpass", ""],
  ["core.alternaterefscommand", ""],
  ["gpg.ssh.defaultkeycommand", ""],
  ["http.cookiefile", devNull]
]);
var NAMED_KEYS = /* @__PURE__ */ new Map([
  ["filter.clean", ""],
  ["filter.smudge", ""],
  ["filter.process", ""],
  ["filter.required", "false"],
  ["diff.command", ""],
  ["diff.textconv", ""],
  ["merge.driver", ""],
  ["remote.uploadpack", "git-upload-pack"],
  ["remote.receivepack", "git-receive-pack"],
  // `http.<url>.*` beats `http.*` for a matching URL.
  ["http.cookiefile", devNull],
  ["http.savecookies", "false"]
]);
var namedKeyClass = (key) => {
  const first = key.indexOf(".");
  const last = key.lastIndexOf(".");
  if (first === -1 || first === last) {
    return void 0;
  }
  return `${key.slice(0, first)}.${key.slice(last + 1)}`;
};
var isCredentialHelperKey = (key) => key.startsWith("credential.") && key.endsWith(".helper");
var pinnedOverrides = (entries) => PINNED_GROUPS.flatMap(([keys, neutral]) => {
  const value = lastTrustedValue(entries, keys) ?? neutral;
  return keys.map((key) => [key, value]);
});
var neutralForRepoSetKey = (key) => {
  const exact = REPO_SET_KEYS.get(key);
  if (exact !== void 0) {
    return exact;
  }
  const named2 = namedKeyClass(key);
  return named2 === void 0 ? void 0 : NAMED_KEYS.get(named2);
};
var repoSetOverrides = (entries) => {
  const repoKeys = new Set(
    entries.filter((e) => !isTrusted(e)).map((e) => e.key)
  );
  const overrides = [];
  for (const key of repoKeys) {
    const neutral = neutralForRepoSetKey(key);
    if (neutral !== void 0) {
      overrides.push([key, lastTrustedValue(entries, [key]) ?? neutral]);
    }
  }
  if (repoKeys.has("core.gitproxy")) {
    overrides.push(["protocol.git.allow", "never"]);
  }
  return overrides;
};
var credentialOverrides = (entries) => {
  const keys = /* @__PURE__ */ new Set([
    "credential.helper",
    ...entries.map((e) => e.key).filter((key) => isCredentialHelperKey(key))
  ]);
  return [
    ...[...keys].map((key) => [key, ""]),
    ...entries.filter((e) => isTrusted(e) && keys.has(e.key)).map((e) => [e.key, e.value ?? ""])
  ];
};
var hardeningOverrides = (entries) => [
  ...pinnedOverrides(entries),
  ...repoSetOverrides(entries),
  ...credentialOverrides(entries),
  ...hookOverrides(entries),
  ...FORCED_KEYS
];
var withConfigOverrides = (env, overrides) => {
  const existing = Number(env["GIT_CONFIG_COUNT"] ?? "0");
  const start = Number.isInteger(existing) && existing > 0 ? existing : 0;
  const result = {
    ...env,
    GIT_CONFIG_COUNT: String(start + overrides.length)
  };
  for (const [offset, [key, value]] of overrides.entries()) {
    result[`GIT_CONFIG_KEY_${start + offset}`] = key;
    result[`GIT_CONFIG_VALUE_${start + offset}`] = value;
  }
  return result;
};
var attempt = (call) => Effect_exports.async((resume) => {
  call((error, value) => {
    resume(
      Effect_exports.succeed(error === null ? Option_exports.some(value) : Option_exports.none())
    );
  });
});
var realPath = (p) => attempt((done) => {
  hostRealpath(p, done);
});
var readText = (p) => attempt((done) => {
  readFile(p, "utf8", done);
});
var statOf = (p) => attempt((done) => {
  lstat(p, done);
});
var ensureDir = (p) => attempt((done) => {
  mkdir$1(p, { recursive: true }, done);
});
var listDir = (p) => attempt((done) => {
  readdir$1(p, done);
});
var ensureFile = (p, contents = "") => attempt((done) => {
  writeFile$1(p, contents, { flag: "wx" }, (error) => {
    done(error, void 0);
  });
});
var replaceFile = (p, contents) => attempt((done) => {
  const temp = `${p}.${randomUUID()}.tmp`;
  writeFile$1(temp, contents, { flag: "wx" }, (writeError2) => {
    if (writeError2 !== null) {
      done(writeError2, void 0);
      return;
    }
    rename(temp, p, (renameError) => {
      if (renameError === null) {
        done(null, void 0);
        return;
      }
      unlink(temp, () => {
        done(renameError, void 0);
      });
    });
  });
});

// src/gitLayout.ts
var GITDIR_LINE = /^gitdir: (?<path>.+)$/u;
var readGitLayout = (dir) => Effect_exports.gen(function* () {
  const dotGit = join(dir, ".git");
  const stat5 = yield* statOf(dotGit);
  if (Option_exports.isNone(stat5)) {
    return { kind: "missing" };
  }
  if (stat5.value.isDirectory()) {
    const gitDir = yield* realPath(dotGit);
    return Option_exports.isSome(gitDir) ? {
      kind: "directory",
      gitDir: gitDir.value,
      commonDir: gitDir.value,
      pointerFile: void 0,
      gitDirAsWritten: void 0,
      commonDirAsWritten: void 0
    } : { kind: "invalid", problem: "unresolvable", path: dotGit };
  }
  if (!stat5.value.isFile()) {
    return { kind: "other" };
  }
  return yield* readPointer(dir, dotGit);
});
var readPointerFile = (dir, dotGit) => Effect_exports.gen(function* () {
  const text = yield* readText(dotGit);
  if (Option_exports.isNone(text)) {
    return { kind: "invalid", problem: "unreadable", path: dotGit };
  }
  const target = GITDIR_LINE.exec(text.value.trim())?.groups?.["path"];
  if (target === void 0) {
    return { kind: "invalid", problem: "not-a-pointer", file: dotGit };
  }
  const gitDirAsWritten = resolve(dir, target);
  const gitDir = yield* realPath(gitDirAsWritten);
  const file = yield* realPath(dotGit);
  return Option_exports.isSome(gitDir) && Option_exports.isSome(file) ? { file: file.value, gitDirAsWritten, gitDir: gitDir.value } : { kind: "invalid", problem: "unresolvable", path: gitDirAsWritten };
});
var commondirOf = (gitDir) => Effect_exports.gen(function* () {
  const file = join(gitDir, "commondir");
  if (Option_exports.isNone(yield* statOf(file))) {
    return { kind: "absent" };
  }
  const text = yield* readText(file);
  return Option_exports.isSome(text) ? { kind: "text", text: text.value } : { kind: "unreadable", path: file };
});
var isModuleGitDir = (gitDir) => {
  const parts = gitDir.split(/[\\/]/u);
  const dotGit = parts.lastIndexOf(".git");
  return dotGit !== -1 && parts[dotGit + 1] === "modules" && parts.length > dotGit + 2;
};
var ownCommonDir = (pointer, dotGit) => Effect_exports.gen(function* () {
  const { file, gitDir, gitDirAsWritten } = pointer;
  const head = yield* statOf(join(gitDir, "HEAD"));
  return isModuleGitDir(gitDir) && Option_exports.isSome(head) && head.value.isFile() ? {
    kind: "absorbed-submodule",
    gitDir,
    commonDir: gitDir,
    pointerFile: file,
    gitDirAsWritten,
    commonDirAsWritten: gitDirAsWritten
  } : {
    kind: "invalid",
    problem: "not-a-submodule",
    file: dotGit,
    gitDir
  };
});
var withCommondir = (pointer, dotGit, commondir) => Effect_exports.gen(function* () {
  const { file, gitDir, gitDirAsWritten } = pointer;
  const named2 = resolve(gitDir, commondir.trim());
  const commonDir = yield* realPath(named2);
  if (Option_exports.isNone(commonDir)) {
    return { kind: "invalid", problem: "unresolvable", path: named2 };
  }
  if (commonDir.value === gitDir) {
    return yield* ownCommonDir(pointer, dotGit);
  }
  const layoutParent = yield* realPath(dirname(dirname(gitDir)));
  return basename(dirname(gitDir)) === "worktrees" && Option_exports.isSome(layoutParent) && layoutParent.value === commonDir.value ? {
    kind: "linked-worktree",
    gitDir,
    commonDir: commonDir.value,
    pointerFile: file,
    gitDirAsWritten,
    commonDirAsWritten: resolve(gitDirAsWritten, "..", "..")
  } : {
    kind: "invalid",
    problem: "not-a-worktree",
    file: dotGit,
    gitDir,
    commonDir: commonDir.value
  };
});
var readPointer = (dir, dotGit) => Effect_exports.gen(function* () {
  const pointer = yield* readPointerFile(dir, dotGit);
  if ("kind" in pointer) {
    return pointer;
  }
  const commondir = yield* commondirOf(pointer.gitDir);
  if (commondir.kind === "unreadable") {
    return { kind: "invalid", problem: "unreadable", path: commondir.path };
  }
  return commondir.kind === "text" ? yield* withCommondir(pointer, dotGit, commondir.text) : yield* ownCommonDir(pointer, dotGit);
});

// src/hostGitDir.ts
var refusal = (args, message) => new HostGitError({
  message: `Refusing to run git on the host: ${message}`,
  args,
  stdout: "",
  stderr: ""
});
var isManagedWorktree = (dir) => {
  const parent = dirname(resolve(dir));
  return basename(parent) === "worktrees" && basename(dirname(parent)) === ".sandcastle";
};
var problemMessage = (p) => {
  switch (p.problem) {
    case "not-a-pointer": {
      return `${p.file} is not a gitdir pointer`;
    }
    case "unreadable": {
      return `cannot read ${p.path}`;
    }
    case "unresolvable": {
      return `cannot resolve ${p.path}`;
    }
    case "not-a-worktree": {
      return `${p.file} points at ${p.gitDir}, which is not a worktree of ${p.commonDir}`;
    }
    case "not-a-submodule": {
      return `${p.file} points at ${p.gitDir}, which is neither a linked worktree's admin dir nor a submodule's git dir`;
    }
  }
};
var invalidRefusal = (args, problem) => refusal(args, problemMessage(problem));
var commonDirOf = (args, repoDir) => Effect_exports.gen(function* () {
  const reading = yield* readGitLayout(repoDir);
  if (reading.kind === "invalid") {
    return yield* invalidRefusal(args, reading);
  }
  return reading.kind === "missing" || reading.kind === "other" ? yield* refusal(args, `cannot stat ${join(repoDir, ".git")}`) : reading.commonDir;
});
var resolveGitDirPins = (cwd, args) => Effect_exports.gen(function* () {
  const dotGit = join(cwd, ".git");
  const managed = isManagedWorktree(cwd);
  const reading = yield* readGitLayout(cwd);
  if (reading.kind === "invalid") {
    return yield* invalidRefusal(args, reading);
  }
  if (reading.kind === "other") {
    return yield* refusal(args, `${dotGit} is not a regular file`);
  }
  const notAWorktree = refusal(
    args,
    `${dotGit} is not a worktree's .git file`
  );
  const none = {};
  if (reading.kind === "missing" || reading.kind === "directory") {
    return managed ? yield* notAWorktree : none;
  }
  if (reading.kind === "absorbed-submodule") {
    const submodule = {
      GIT_DIR: reading.gitDir,
      GIT_COMMON_DIR: reading.gitDir,
      GIT_WORK_TREE: cwd
    };
    return managed ? yield* notAWorktree : submodule;
  }
  if (managed) {
    const repoDir = dirname(dirname(dirname(resolve(cwd))));
    const expected = yield* commonDirOf(args, repoDir);
    if (reading.commonDir !== expected) {
      return yield* refusal(
        args,
        `${dotGit} leads to ${reading.commonDir}, not to ${expected}`
      );
    }
  }
  return {
    GIT_DIR: reading.gitDir,
    GIT_COMMON_DIR: reading.commonDir,
    GIT_WORK_TREE: cwd
  };
});
var INCLUDED_SCOPE = "included";
var MAX_INCLUDE_DEPTH = 10;
var isIncludeKey = (key) => key === "include.path" || key.startsWith("includeif.") && key.endsWith(".path");
var includeTarget = (entry, cwd, env) => {
  const path = entry.value;
  if (path === void 0 || path === "" || !entry.origin.startsWith("file:")) {
    return void 0;
  }
  const including = resolve(cwd, entry.origin.slice("file:".length));
  if (path.startsWith("~/")) {
    const home = env["HOME"];
    return home === void 0 ? void 0 : join(home, path.slice(2));
  }
  if (path.startsWith("~") || path.startsWith("%(prefix)/")) {
    return void 0;
  }
  return isAbsolute(path) ? path : resolve(dirname(including), path);
};
var isRegularFile = (path) => Effect_exports.async((resume) => {
  stat$1(path, (error, stats) => {
    resume(Effect_exports.succeed(error === null && stats?.isFile() === true));
  });
});
var repoIncludedEntries = (entries, { cwd, env, listFile }) => Effect_exports.gen(function* () {
  const seen = /* @__PURE__ */ new Set();
  const found = [];
  let pending = entries.filter((e) => !isTrusted(e) && isIncludeKey(e.key));
  for (let depth = 0; depth < MAX_INCLUDE_DEPTH && pending.length > 0; depth++) {
    const next = [];
    for (const include of pending) {
      const file = includeTarget(include, cwd, env);
      if (file !== void 0 && !seen.has(file)) {
        seen.add(file);
        if (yield* isRegularFile(file)) {
          const read = parseFileConfigList(
            yield* listFile(file),
            file,
            INCLUDED_SCOPE
          );
          found.push(...read);
          next.push(...read.filter((e) => isIncludeKey(e.key)));
        }
      }
    }
    pending = next;
  }
  return found;
});
var SAFE_PROTOCOLS = "file:git:http:https:ssh";
var pathKey = (env) => Object.keys(env).find((key) => key.toUpperCase() === "PATH") ?? "PATH";
var attempt2 = (call) => Effect_exports.async((resume) => {
  call((error, value) => {
    resume(
      Effect_exports.succeed(error === null ? Option_exports.some(value) : Option_exports.none())
    );
  });
});
var formsOf = (p) => attempt2((done) => {
  hostRealpath(p, done);
}).pipe(
  Effect_exports.map(
    (real) => Option_exports.isSome(real) ? [resolve(p), real.value] : [resolve(p)]
  )
);
var isWithin = (child, parent) => {
  const rel = relative(parent, child);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
};
var repoRoots = (cwd, commonDir) => {
  if (commonDir === void 0) {
    return [cwd];
  }
  return basename(commonDir) === ".git" ? [cwd, commonDir, dirname(commonDir)] : [cwd, commonDir];
};
var trustedPath = (pathValue, roots) => Effect_exports.gen(function* () {
  const rootForms = (yield* Effect_exports.all(roots.map((r) => formsOf(r)))).flat();
  const entries = pathValue.split(delimiter).filter((entry) => entry !== "" && isAbsolute(entry));
  const checked = yield* Effect_exports.all(
    entries.map(
      (entry) => formsOf(entry).pipe(
        Effect_exports.map((forms) => ({
          entry,
          inside: forms.some(
            (form) => rootForms.some((root) => isWithin(form, root))
          )
        }))
      )
    ),
    { concurrency: "unbounded" }
  );
  return checked.filter(({ inside }) => !inside).map(({ entry }) => entry).join(delimiter);
});
var isExecutableFile = (p) => Effect_exports.gen(function* () {
  const info = yield* attempt2((done) => {
    stat$1(p, done);
  });
  if (Option_exports.isNone(info) || !info.value.isFile()) {
    return false;
  }
  const executable = yield* attempt2((done) => {
    access$1(p, constants.X_OK, (error) => {
      done(error, void 0);
    });
  });
  return Option_exports.isSome(executable);
});
var findGit = (pathValue, env) => Effect_exports.gen(function* () {
  const extensions = process.platform === "win32" ? (env["PATHEXT"] ?? ".COM;.EXE;.BAT;.CMD").split(";").filter((ext) => ext.length > 0) : [""];
  const candidates = pathValue.split(delimiter).flatMap((dir) => extensions.map((ext) => join(dir, `git${ext}`)));
  for (const candidate of candidates) {
    if (yield* isExecutableFile(candidate)) {
      return Option_exports.some(candidate);
    }
  }
  return Option_exports.none();
});
var withTrustedPrograms = (env, roots) => Effect_exports.gen(function* () {
  const key = pathKey(env);
  return {
    ...env,
    [key]: yield* trustedPath(env[key] ?? "", roots),
    GIT_ALLOW_PROTOCOL: env["GIT_ALLOW_PROTOCOL"] ?? SAFE_PROTOCOLS
  };
});
var pathOf = (env) => env[pathKey(env)] ?? "";

// src/hostGit.ts
var MAX_BUFFER = 10 * 1024 * 1024;
var ignoreStdinError = () => void 0;
var spawnGit = (args, { git: git2, cwd, env, input = "" }) => Effect_exports.async((resume) => {
  const child = execFile(
    git2,
    [...args],
    { cwd, env, maxBuffer: MAX_BUFFER, encoding: "utf8" },
    (error, stdout, stderr) => {
      if (error) {
        resume(
          Effect_exports.fail(
            new HostGitError({
              message: stderr.trim() || error.message,
              args,
              stdout,
              stderr
            })
          )
        );
        return;
      }
      resume(Effect_exports.succeed({ stdout, stderr }));
    }
  );
  child.stdin?.on("error", ignoreStdinError);
  child.stdin?.end(input);
});
var startKillableGit = (args, { git: git2, cwd, env, input = "" }) => {
  const child = spawn(git2, [...args], {
    cwd,
    env,
    detached: process.platform !== "win32"
  });
  const tree = watchProcessTree(child);
  const output = { stdout: "", stderr: "" };
  const state = { done: false };
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    output.stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output.stderr += chunk;
  });
  const exited = once(child, "close").then(
    ([code]) => typeof code === "number" ? code : null,
    (error) => error instanceof Error ? error : new Error(String(error))
  );
  void exited.finally(() => {
    state.done = true;
    tree.settled();
  });
  child.stdin.on("error", ignoreStdinError);
  child.stdin.end(input);
  return { tree, output, exited, state };
};
var awaitKillableGit = (args, git2, started) => Effect_exports.promise(() => started.exited).pipe(
  Effect_exports.flatMap((result) => {
    const { output } = started;
    if (result === 0) {
      return Effect_exports.succeed({ ...output });
    }
    const reason = result instanceof Error ? result.message : output.stderr.trim() || `Command failed: ${git2} ${args.join(" ")} (exit ${result})`;
    return Effect_exports.fail(
      new HostGitError({ message: reason, args, ...output })
    );
  })
);
var spawnKillableGit = (args, options, killAfterMs) => Effect_exports.acquireUseRelease(
  Effect_exports.sync(() => startKillableGit(args, options)),
  (started) => awaitKillableGit(args, options.git, started).pipe(
    Effect_exports.timeoutFail({
      duration: Duration_exports.millis(killAfterMs),
      onTimeout: () => new HostGitError({
        message: `git ${args.join(" ")} did not finish within ${killAfterMs}ms, so it was stopped`,
        args,
        ...started.output
      })
    })
  ),
  (started) => started.state.done ? Effect_exports.void : Effect_exports.promise(started.tree.kill)
);
var runGit = (args, options) => options.killAfterMs === void 0 ? spawnGit(args, options) : spawnKillableGit(args, options, options.killAfterMs);
var hostGitOutput = (args, cwd, options) => Effect_exports.gen(function* () {
  const pins = yield* resolveGitDirPins(cwd, args);
  const env = yield* withTrustedPrograms(
    {
      ...process.env,
      ...options?.env,
      ...pins,
      // Several callers match git's messages; under a localized locale they
      // would silently stop matching (issue #595).
      LC_ALL: "C",
      GIT_TERMINAL_PROMPT: "0"
    },
    repoRoots(cwd, pins["GIT_COMMON_DIR"])
  );
  const found = yield* findGit(pathOf(env), env);
  if (Option_exports.isNone(found)) {
    return yield* new HostGitError({
      message: "git was not found on PATH (outside the repository)",
      args,
      stdout: "",
      stderr: ""
    });
  }
  const git2 = found.value;
  const listConfig = (flags) => spawnGit(["config", ...flags, "--list", "-z"], { git: git2, cwd, env }).pipe(
    Effect_exports.map((o) => o.stdout),
    Effect_exports.orElseSucceed(() => "")
  );
  const listed = parseConfigList(
    yield* listConfig(["--show-scope", "--show-origin"])
  );
  const included = yield* repoIncludedEntries(listed, {
    cwd,
    env,
    listFile: (file) => listConfig(["--file", file, "--no-includes"])
  });
  const overrides = hardeningOverrides([...listed, ...included]);
  return yield* runGit(args, {
    git: git2,
    cwd,
    ...options,
    env: withConfigOverrides(env, overrides)
  });
});
var hostGit = (args, cwd, options) => hostGitOutput(args, cwd, options).pipe(Effect_exports.map((o) => o.stdout));
var git = (args, cwd) => hostGit(args, cwd).pipe(
  Effect_exports.mapError((e) => new WorktreeError({ message: e.message }))
);
var isWithin2 = (child, parent) => {
  const rel = relative(parent, child);
  return rel === "" || !isAbsolute(rel) && rel !== ".." && !rel.startsWith("../");
};
var isLayout = (reading) => reading.kind === "directory" || reading.kind === "linked-worktree" || reading.kind === "absorbed-submodule";
var commonDirOf2 = (dir) => Effect_exports.map(
  readGitLayout(dir),
  (reading) => isLayout(reading) ? Option_exports.some(reading.commonDir) : Option_exports.none()
);
var GITLINK_MODE = "160000";
var gitlinkOf = (record) => {
  const tab = record.indexOf("	");
  const [mode, , commit] = record.slice(0, tab).split(" ");
  return tab > 0 && mode === GITLINK_MODE && commit !== void 0 ? [{ path: record.slice(tab + 1), commit }] : [];
};
var gitlinksOf = (dir) => git(["ls-tree", "-r", "-z", "--full-tree", "HEAD"], dir).pipe(
  Effect_exports.map((out) => out.split("\0").flatMap((record) => gitlinkOf(record)))
);
var SUBMODULE_PATH = /^submodule\..*\.path$/u;
var entryOf = (record) => {
  const nl = record.indexOf("\n");
  const key = record.slice(0, nl);
  return nl > 0 && SUBMODULE_PATH.test(key) ? [
    {
      name: key.slice("submodule.".length, -".path".length),
      path: record.slice(nl + 1)
    }
  ] : [];
};
var submoduleEntriesOf = (dir) => git(
  [
    "config",
    "--file",
    join(dir, ".gitmodules"),
    "-z",
    "--get-regexp",
    SUBMODULE_PATH.source
  ],
  dir
).pipe(
  Effect_exports.map((out) => out.split("\0").flatMap((record) => entryOf(record))),
  Effect_exports.catchAll(() => Effect_exports.succeed([]))
);
var submoduleGitDirOf = (dir, path) => Effect_exports.gen(function* () {
  const own = yield* commonDirOf2(dir);
  const reading = yield* readGitLayout(join(dir, path));
  return Option_exports.isSome(own) && isLayout(reading) && isWithin2(reading.commonDir, join(own.value, "modules")) ? Option_exports.some(reading.commonDir) : Option_exports.none();
});
var moduleGitDirsUnder = (modules) => Effect_exports.gen(function* () {
  const found = [];
  const names = Option_exports.getOrElse(yield* listDir(modules), () => []);
  for (const name of names) {
    const dir = join(modules, name);
    const info = yield* statOf(dir);
    const head = yield* statOf(join(dir, "HEAD"));
    if (Option_exports.isNone(info) || !info.value.isDirectory()) {
      continue;
    }
    found.push(
      ...Option_exports.isSome(head) && head.value.isFile() ? [dir, ...yield* moduleGitDirsUnder(join(dir, "modules"))] : yield* moduleGitDirsUnder(dir)
    );
  }
  return found;
});
var modulesUnder = (gitDir) => moduleGitDirsUnder(join(gitDir, "modules"));
var worktreeRecordsOf = (gitDir) => Effect_exports.gen(function* () {
  const adminRoot = join(gitDir, "worktrees");
  const records = [];
  const names = Option_exports.getOrElse(yield* listDir(adminRoot), () => []);
  for (const name of names) {
    const adminDir = join(adminRoot, name);
    const info = yield* statOf(adminDir);
    if (Option_exports.isNone(info) || !info.value.isDirectory()) {
      continue;
    }
    const gitdir = yield* readText(join(adminDir, "gitdir"));
    const named2 = Option_exports.isSome(gitdir) && gitdir.value.trim() !== "" ? resolve(adminDir, gitdir.value.trim()) : void 0;
    const real = named2 === void 0 ? Option_exports.none() : yield* realPath(named2);
    records.push({
      adminDir,
      checkout: Option_exports.isSome(real) ? Option_exports.some(dirname(real.value)) : Option_exports.none()
    });
  }
  return records;
});
var submoduleWorktreesIn = (dir) => Effect_exports.gen(function* () {
  const commonDir = yield* commonDirOf2(dir);
  const real = yield* realPath(dir);
  if (Option_exports.isNone(commonDir) || Option_exports.isNone(real)) {
    return [];
  }
  const found = [];
  for (const gitDir of yield* modulesUnder(commonDir.value)) {
    for (const record of yield* worktreeRecordsOf(gitDir)) {
      if (Option_exports.isSome(record.checkout) && isWithin2(record.checkout.value, real.value)) {
        found.push({
          gitDir,
          adminDir: record.adminDir,
          checkout: record.checkout.value
        });
      }
    }
  }
  return found;
});
var submoduleCheckoutsIn = (dir) => Effect_exports.gen(function* () {
  if (process.platform === "win32") {
    return [];
  }
  const worktrees = (yield* submoduleWorktreesIn(dir)).map(
    (submoduleWorktree) => submoduleWorktree.checkout
  );
  const checkedOut = [];
  for (const entry of yield* submoduleEntriesOf(dir)) {
    const checkout = resolve(dir, entry.path);
    if (isWithin2(checkout, resolve(dir)) && Option_exports.isSome(yield* submoduleGitDirOf(dir, entry.path))) {
      checkedOut.push(checkout);
    }
  }
  return [.../* @__PURE__ */ new Set([...worktrees, ...checkedOut])];
});
var PREFIX = "sandcastle/submodule";
var dashed = (name) => name.replaceAll(/[^A-Za-z0-9._-]/gu, "-");
var unheldCommitsIn = (commit, cwd) => git(
  ["rev-list", "--count", commit, "--not", "--branches", "--remotes"],
  cwd
).pipe(Effect_exports.map((count) => Number(count.trim())));
var holdingAlready = (name, rescue) => git(["rev-parse", `refs/heads/${name}`], rescue.cwd).pipe(
  Effect_exports.map(
    (at) => at.trim() === rescue.commit ? Option_exports.some(name) : Option_exports.none()
  ),
  Effect_exports.catchAll(() => Effect_exports.succeed(Option_exports.none()))
);
var rescueCommits = (rescue) => Effect_exports.gen(function* () {
  if ((yield* unheldCommitsIn(rescue.commit, rescue.cwd)) === 0) {
    return Option_exports.none();
  }
  const name = `${PREFIX}/${dashed(rescue.path)}/${dashed(rescue.worktree)}`;
  const made = yield* Effect_exports.either(
    git(["branch", name, rescue.commit], rescue.cwd)
  );
  if (made._tag === "Right") {
    return Option_exports.some(name);
  }
  if (!made.left.message.includes("already exists")) {
    return yield* made.left;
  }
  const holding = yield* holdingAlready(name, rescue);
  if (Option_exports.isSome(holding)) {
    return holding;
  }
  const fresh = `${name}/${randomBytes(4).toString("hex")}`;
  yield* git(["branch", fresh, rescue.commit], rescue.cwd);
  return Option_exports.some(fresh);
});
var detachedHeadIn = (record) => Effect_exports.map(readText(join(record, "HEAD")), (text) => {
  const head = Option_exports.getOrElse(text, () => "").trim();
  return /^[0-9a-f]{40}$/u.test(head) ? Option_exports.some(head) : Option_exports.none();
});
var rescueRecord = (record, rescue) => Effect_exports.gen(function* () {
  const head = yield* detachedHeadIn(record);
  if (Option_exports.isNone(head)) {
    return Option_exports.none();
  }
  return yield* rescueCommits({ ...rescue, commit: head.value });
});
var skipSubmoduleUpdate = (worktreePath, path) => Effect_exports.gen(function* () {
  const entry = (yield* submoduleEntriesOf(worktreePath)).find(
    (e) => e.path === path
  );
  if (entry === void 0) {
    return;
  }
  const enabled = yield* git(
    ["config", "--get", "extensions.worktreeConfig"],
    worktreePath
  ).pipe(Effect_exports.orElseSucceed(() => ""));
  if (enabled.trim() !== "true") {
    yield* git(["config", "extensions.worktreeConfig", "true"], worktreePath);
  }
  yield* git(
    ["config", "--worktree", `submodule.${entry.name}.update`, "none"],
    worktreePath
  );
});
var mainCheckoutOf = (submodule) => Effect_exports.gen(function* () {
  const own = join(submodule.hostRepoDir, submodule.path);
  const host = yield* readGitLayout(submodule.hostRepoDir);
  if (host.kind === "directory" || host.kind === "absorbed-submodule") {
    return yield* realPath(own);
  }
  const commonDir = yield* commonDirOf2(submodule.hostRepoDir);
  if (Option_exports.isNone(commonDir) || basename(commonDir.value) !== ".git") {
    return Option_exports.none();
  }
  const mainRepo = dirname(commonDir.value);
  return Option_exports.isSome(yield* submoduleGitDirOf(mainRepo, submodule.path)) ? yield* realPath(join(mainRepo, submodule.path)) : Option_exports.none();
});
var repairCoreWorktree = (submodule) => Effect_exports.gen(function* () {
  const gitDir = yield* submoduleGitDirOf(
    submodule.hostRepoDir,
    submodule.path
  );
  if (Option_exports.isNone(gitDir)) {
    return;
  }
  const cwd = join(submodule.hostRepoDir, submodule.path);
  const current = yield* git(["config", "--get", "core.worktree"], cwd).pipe(
    Effect_exports.orElseSucceed(() => "")
  );
  const named2 = current.trim();
  if (named2 === "") {
    return;
  }
  const main = yield* mainCheckoutOf(submodule);
  const pointsTo = yield* realPath(resolve(gitDir.value, named2));
  if (Option_exports.isNone(main) || Option_exports.contains(pointsTo, main.value)) {
    return;
  }
  yield* git(
    ["config", "core.worktree", relative(gitDir.value, main.value)],
    cwd
  );
  yield* Console_exports.log(
    `Pointed the git dir of submodule '${submodule.path}' back at its checkout in the host repo (its core.worktree named ${named2})`
  );
});
var CLOSING_PREFIX = ".closing-";
var toWorktreeError = (e) => new WorktreeError({ message: e.message });
var isSymlink = (path) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  return Option_exports.isSome(yield* Effect_exports.option(fs.readLink(path)));
});
var realPathOf = (path) => Effect_exports.async((resume) => {
  hostRealpath(path, (error, real) => {
    resume(
      Effect_exports.succeed(error === null ? Option_exports.some(real) : Option_exports.none())
    );
  });
});
var realPathOrSelf = (path) => realPathOf(path).pipe(Effect_exports.map(Option_exports.getOrElse(() => path)));
var checkedAdminRoot = (repoDir) => Effect_exports.gen(function* () {
  const { stdout } = yield* hostGitOutput(
    ["rev-parse", "--git-common-dir"],
    repoDir
  ).pipe(Effect_exports.mapError(toWorktreeError));
  const root = join(
    resolve(repoDir, stdout.replace(/\r?\n$/u, "")),
    "worktrees"
  );
  if (yield* isSymlink(root)) {
    return yield* new WorktreeError({
      message: `${root} is a symlink, so Sandcastle won't manage worktrees through it. Delete the symlink, then try again.`
    });
  }
  return root;
});
var PRUNE_LINE_START = "Removing worktrees/";
var candidateNames = (line) => {
  if (!line.startsWith(PRUNE_LINE_START)) {
    return [];
  }
  const rest = line.slice(PRUNE_LINE_START.length);
  const names = [];
  for (let at = rest.indexOf(": "); at !== -1; at = rest.indexOf(": ", at + 1)) {
    names.push(rest.slice(0, at));
  }
  return names.filter((name) => !/^\.{1,2}$|[\\/]/u.test(name));
};
var isPrunable = (adminRoot, name) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const record = join(adminRoot, name);
  const info = yield* Effect_exports.option(fs.stat(record));
  if (Option_exports.isNone(info)) {
    return yield* isSymlink(record);
  }
  if ((yield* isSymlink(record)) || info.value.type !== "Directory") {
    return true;
  }
  if (yield* fs.exists(join(record, "locked")).pipe(Effect_exports.orElseSucceed(() => true))) {
    return false;
  }
  const gitdir = yield* Effect_exports.option(
    fs.readFileString(join(record, "gitdir"))
  );
  if (Option_exports.isNone(gitdir) || gitdir.value.trim() === "") {
    return true;
  }
  const pointer = resolve(record, gitdir.value.trim());
  return !(yield* fs.exists(pointer).pipe(Effect_exports.orElseSucceed(() => true)));
});
var leadsOutOfRepo = (repoDir) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const realRepo = yield* realPathOrSelf(repoDir);
  const sandcastleDir = join(repoDir, ".sandcastle");
  for (const path of [sandcastleDir, join(sandcastleDir, "worktrees")]) {
    const present = (yield* isSymlink(path)) || (yield* fs.exists(path).pipe(Effect_exports.orElseSucceed(() => true)));
    if (!present) {
      return false;
    }
    const real = yield* realPathOf(path);
    if (Option_exports.isNone(real) || !real.value.startsWith(`${realRepo}${sep}`)) {
      return true;
    }
  }
  return false;
});
var isLeftoverWorktree = (entryPath, adminRoot) => Effect_exports.gen(function* () {
  if (basename(entryPath).startsWith(CLOSING_PREFIX)) {
    return true;
  }
  const fs = yield* FileSystem_exports.FileSystem;
  const dotGit = join(entryPath, ".git");
  if (yield* isSymlink(dotGit)) {
    return false;
  }
  const pointer = yield* Effect_exports.option(fs.readFileString(dotGit));
  const path = Option_exports.isSome(pointer) ? /^gitdir: (?<path>.+)$/u.exec(pointer.value.trim())?.groups?.["path"] : void 0;
  if (path === void 0) {
    return false;
  }
  const gitDir = resolve(entryPath, path);
  const root = yield* realPathOrSelf(adminRoot);
  return [adminRoot, root].some(
    (r) => gitDir.startsWith(`${r}${sep}`) || gitDir.startsWith(`${r}/`)
  );
});
var orphanDeletable = (repoDir) => Effect_exports.gen(function* () {
  if (!(yield* leadsOutOfRepo(repoDir))) {
    return () => Effect_exports.succeed(true);
  }
  const adminRoot = yield* checkedAdminRoot(repoDir);
  return (entryPath) => isLeftoverWorktree(entryPath, adminRoot);
});
var recordsAsideDir = (repoDir, adminRoot) => Effect_exports.gen(function* () {
  return (yield* leadsOutOfRepo(repoDir)) ? dirname(adminRoot) : join(repoDir, ".sandcastle", "worktrees");
});
var isNotFound = (e) => e._tag === "SystemError" && e.reason === "NotFound";
var moveAside = (target, dir) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const aside = join(dir, `${CLOSING_PREFIX}${randomUUID()}`);
  yield* fs.rename(target, aside);
  return Option_exports.some(aside);
}).pipe(
  Effect_exports.catchIf(isNotFound, () => Effect_exports.succeed(Option_exports.none())),
  Effect_exports.mapError(
    (e) => new WorktreeError({
      message: `Kept ${target}: Sandcastle deletes it only once it has moved it aside, and couldn't (${e.message}). That happens when it is on another drive, or when a program has a file in it open. Close what's using it, then delete it and run \`git worktree prune\` yourself.`
    })
  )
);
var moveBack = (moved, target) => Effect_exports.gen(function* () {
  if (Option_exports.isSome(moved)) {
    const fs = yield* FileSystem_exports.FileSystem;
    yield* fs.rename(moved.value, target).pipe(Effect_exports.ignore);
  }
});
var deleteMoved = (moved) => Effect_exports.gen(function* () {
  if (Option_exports.isNone(moved)) {
    return;
  }
  const fs = yield* FileSystem_exports.FileSystem;
  yield* fs.remove(moved.value, { recursive: true, force: true }).pipe(
    Effect_exports.catchAll(
      (e) => Console_exports.warn(`Could not delete ${moved.value}: ${e.message}`)
    )
  );
});
var removeOrphan = (entryPath) => basename(entryPath).startsWith(CLOSING_PREFIX) ? deleteMoved(Option_exports.some(entryPath)) : moveAside(entryPath, dirname(entryPath)).pipe(
  Effect_exports.flatMap(deleteMoved)
);
var pruneRecords = (repoDir) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const adminRoot = yield* checkedAdminRoot(repoDir);
  const { stdout, stderr } = yield* hostGitOutput(
    ["worktree", "prune", "--dry-run", "--verbose"],
    repoDir
  ).pipe(Effect_exports.mapError(toWorktreeError));
  const candidates = new Set(
    `${stdout}
${stderr}`.split(/\r?\n/u).flatMap((line) => candidateNames(line))
  );
  const names = [];
  for (const name of candidates) {
    if (yield* isPrunable(adminRoot, name)) {
      names.push(name);
    }
  }
  if (names.length === 0) {
    return;
  }
  const aside = yield* recordsAsideDir(repoDir, adminRoot);
  yield* fs.makeDirectory(aside, { recursive: true }).pipe(Effect_exports.mapError(toWorktreeError));
  for (const name of names) {
    yield* deleteMoved(yield* moveAside(join(adminRoot, name), aside));
  }
});
var adminDirOf = (worktreePath) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const pins = yield* resolveGitDirPins(worktreePath, ["worktree", "remove"]);
  const adminDir = pins["GIT_DIR"];
  if (adminDir === void 0) {
    return yield* new WorktreeError({
      message: `${worktreePath} is not a git worktree`
    });
  }
  const backPointer = yield* fs.readFileString(join(adminDir, "gitdir"));
  const recorded = dirname(resolve(adminDir, backPointer.trim()));
  if ((yield* realPathOrSelf(recorded)) !== (yield* realPathOrSelf(worktreePath))) {
    return yield* new WorktreeError({
      message: `${adminDir} is the record of ${recorded}, not of ${worktreePath}`
    });
  }
  if (yield* fs.exists(join(adminDir, "locked"))) {
    return yield* new WorktreeError({
      message: `${worktreePath} is locked (git worktree lock)`
    });
  }
  return adminDir;
}).pipe(Effect_exports.mapError(toWorktreeError));
var removeWorktree = (worktreePath) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const worktreesDir = dirname(worktreePath);
  const repoDir = dirname(dirname(worktreesDir));
  const present = yield* fs.exists(worktreePath).pipe(Effect_exports.mapError(toWorktreeError));
  if (!present) {
    return yield* pruneRecords(repoDir);
  }
  const adminDir = yield* adminDirOf(worktreePath);
  const recordsAside = yield* recordsAsideDir(
    repoDir,
    yield* checkedAdminRoot(repoDir)
  );
  const worktree = yield* moveAside(worktreePath, worktreesDir);
  const record = yield* moveAside(adminDir, recordsAside).pipe(
    Effect_exports.tapError(() => moveBack(worktree, worktreePath))
  );
  yield* deleteMoved(worktree);
  yield* deleteMoved(record);
});

// src/submoduleTidy.ts
var staleRecordsIn = (gitDir, submodule) => Effect_exports.gen(function* () {
  const { stdout, stderr } = yield* hostGitOutput(
    ["worktree", "prune", "--dry-run", "--verbose"],
    join(submodule.hostRepoDir, submodule.path)
  ).pipe(Effect_exports.mapError(toWorktreeError));
  const lines = `${stdout}
${stderr}`.split(/\r?\n/u);
  const candidates = new Set(lines.flatMap((line) => candidateNames(line)));
  const stale = [];
  for (const name of candidates) {
    if (yield* isPrunable(join(gitDir, "worktrees"), name)) {
      stale.push(name);
    }
  }
  return stale;
});
var pruneRecordsOf = (gitDir, submodule) => Effect_exports.gen(function* () {
  const stale = yield* staleRecordsIn(gitDir, submodule);
  if (stale.length === 0) {
    return;
  }
  const aside = yield* recordsAsideDir(
    submodule.hostRepoDir,
    yield* checkedAdminRoot(submodule.hostRepoDir)
  );
  for (const name of stale) {
    const record = join(gitDir, "worktrees", name);
    const rescued = yield* rescueRecord(record, {
      cwd: join(submodule.hostRepoDir, submodule.path),
      path: submodule.path,
      worktree: name
    });
    if (Option_exports.isSome(rescued)) {
      yield* Console_exports.warn(
        `Kept the commits of a submodule worktree of '${submodule.path}' (record ${name}) on branch '${rescued.value}' of the submodule`
      );
    }
    yield* moveAside(record, aside).pipe(
      Effect_exports.flatMap(deleteMoved),
      Effect_exports.catchAll((e) => Console_exports.warn(`Kept ${record}: ${e.message}`))
    );
  }
});
var tidySubmodules = (hostRepoDir) => Effect_exports.gen(function* () {
  if (process.platform === "win32") {
    return;
  }
  for (const link of yield* gitlinksOf(hostRepoDir)) {
    const gitDir = yield* submoduleGitDirOf(hostRepoDir, link.path);
    if (Option_exports.isNone(gitDir)) {
      continue;
    }
    const submodule = { hostRepoDir, path: link.path };
    yield* repairCoreWorktree(submodule);
    yield* pruneRecordsOf(gitDir.value, submodule);
  }
});

// src/submoduleWorktreeRemoval.ts
var leadsToItsRecord = (submoduleWorktree) => Effect_exports.map(
  readGitLayout(submoduleWorktree.checkout),
  (reading) => reading.kind === "linked-worktree" ? reading.gitDir === submoduleWorktree.adminDir && reading.commonDir === submoduleWorktree.gitDir : false
);
var keepCommitsOf = (worktreePath, submoduleWorktree) => Effect_exports.gen(function* () {
  const { checkout } = submoduleWorktree;
  if ((yield* git(["status", "--porcelain"], checkout)).trim() !== "") {
    return yield* new WorktreeError({
      message: `${checkout} has uncommitted changes`
    });
  }
  const rescued = yield* rescueCommits({
    cwd: checkout,
    commit: (yield* git(["rev-parse", "HEAD"], checkout)).trim(),
    path: relative(worktreePath, checkout),
    worktree: basename(worktreePath)
  });
  if (Option_exports.isSome(rescued)) {
    yield* Console_exports.warn(
      `Kept the commits of the submodule worktree ${checkout} on branch '${rescued.value}' of its submodule`
    );
  }
});
var leaveRecord = (submoduleWorktree) => Console_exports.warn(
  `Left the record ${submoduleWorktree.adminDir}: ${submoduleWorktree.checkout} no longer leads to it. \`git worktree prune\` in the submodule removes it.`
);
var forgetRecords = (worktreePath, records) => Effect_exports.gen(function* () {
  if (records.length === 0) {
    return;
  }
  const repoDir = dirname(dirname(dirname(worktreePath)));
  const aside = yield* recordsAsideDir(
    repoDir,
    yield* checkedAdminRoot(repoDir)
  );
  for (const { adminDir } of records) {
    yield* moveAside(adminDir, aside).pipe(
      Effect_exports.flatMap(deleteMoved),
      Effect_exports.catchAll((e) => Console_exports.warn(`Kept ${adminDir}: ${e.message}`))
    );
  }
});
var removeWorktreeAndSubmodules = (worktreePath) => Effect_exports.gen(function* () {
  const kept = [];
  for (const found of yield* submoduleWorktreesIn(worktreePath)) {
    if (yield* leadsToItsRecord(found)) {
      yield* keepCommitsOf(worktreePath, found);
      kept.push(found);
    } else {
      yield* leaveRecord(found);
    }
  }
  yield* removeWorktree(worktreePath);
  yield* forgetRecords(worktreePath, kept);
});
var pruneRecordsAndSubmodules = (repoDir) => Effect_exports.gen(function* () {
  yield* pruneRecords(repoDir);
  yield* tidySubmodules(repoDir);
});
var LockData = Schema_exports.parseJson(
  Schema_exports.Struct({
    pid: Schema_exports.Number,
    branch: Schema_exports.optionalWith(Schema_exports.String, { default: () => "" }),
    acquiredAt: Schema_exports.optionalWith(Schema_exports.String, { default: () => "" })
  })
);
var isReason = (reason) => (e) => e._tag === "SystemError" && e.reason === reason;
var lockPathFor = (repoDir, name) => join(repoDir, ".sandcastle", "locks", `${name}.lock`);
var isProcessAlive = (pid) => {
  if (!Number.isSafeInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return !(typeof error === "object" && error !== null && "code" in error && error.code === "ESRCH");
  }
};
var readLock = (fs, lockPath) => fs.readFileString(lockPath).pipe(
  Effect_exports.map(Option_exports.some),
  Effect_exports.catchIf(isReason("NotFound"), () => Effect_exports.succeedNone)
);
var removeIfUnchanged = (fs, lockPath, staleRaw) => readLock(fs, lockPath).pipe(
  Effect_exports.flatMap(
    (raw) => Option_exports.contains(raw, staleRaw) ? fs.remove(lockPath).pipe(Effect_exports.catchIf(isReason("NotFound"), () => Effect_exports.void)) : Effect_exports.void
  )
);
var tryCreate = (fs, lockPath, content) => {
  const tmp = `${lockPath}.${String(process.pid)}.${randomBytes(4).toString("hex")}.tmp`;
  const exclusive = fs.writeFileString(lockPath, content, { flag: "wx" }).pipe(
    Effect_exports.as(true),
    Effect_exports.catchIf(isReason("AlreadyExists"), () => Effect_exports.succeed(false))
  );
  return fs.writeFileString(tmp, content, { flag: "wx" }).pipe(
    Effect_exports.andThen(fs.link(tmp, lockPath)),
    Effect_exports.as(true),
    Effect_exports.catchAll(
      (e) => isReason("AlreadyExists")(e) ? Effect_exports.succeed(false) : exclusive
    ),
    Effect_exports.ensuring(fs.remove(tmp).pipe(Effect_exports.ignore))
  );
};
var tempFilePid = (entry) => {
  const pid = /\.lock\.(?<pid>\d+)\.[0-9a-f]+\.tmp$/u.exec(entry)?.groups?.["pid"];
  return pid === void 0 ? void 0 : Number(pid);
};

// src/worktreeLock.ts
var heldByPath = /* @__PURE__ */ new Map();
var heldByWorktree = /* @__PURE__ */ new Map();
var liveOwner = (lockPath, raw) => Schema_exports.decodeUnknownOption(LockData)(raw).pipe(
  Option_exports.filter(
    (data) => data.pid === process.pid ? heldByPath.get(lockPath) === raw : isProcessAlive(data.pid)
  )
);
var inUseError = (owner, worktreePath, lockPath) => {
  const since = owner.acquiredAt === "" ? "" : `, since ${owner.acquiredAt}`;
  const detail = owner.branch === "" ? "" : ` (branch '${owner.branch}'${since})`;
  return new WorktreeError({
    message: `Worktree is in use by process ${String(owner.pid)}${detail}. Another run has the worktree at ${worktreePath} open, and two runs on one branch would share it. Wait for that run to finish, or use a different branch. If no such run exists, delete ${lockPath}.`
  });
};
var hold = (fs, lockPath, content) => {
  heldByPath.set(lockPath, content);
  return {
    lockPath,
    release: Effect_exports.suspend(() => {
      if (heldByPath.get(lockPath) !== content) {
        return Effect_exports.void;
      }
      heldByPath.delete(lockPath);
      return removeIfUnchanged(fs, lockPath, content).pipe(Effect_exports.ignore);
    })
  };
};
var attempt3 = (fs, target) => {
  const { lockPath, content, worktreePath } = target;
  const contend = (raw) => Option_exports.match(liveOwner(lockPath, raw), {
    onSome: (owner) => Effect_exports.fail(inUseError(owner, worktreePath, lockPath)),
    onNone: () => removeIfUnchanged(fs, lockPath, raw).pipe(
      Effect_exports.as(Option_exports.none())
    )
  });
  return tryCreate(fs, lockPath, content).pipe(
    Effect_exports.flatMap(
      (created) => created ? Effect_exports.succeed(Option_exports.some(hold(fs, lockPath, content))) : readLock(fs, lockPath).pipe(
        Effect_exports.flatMap(
          Option_exports.match({
            // Released in between: try again.
            onNone: () => Effect_exports.succeed(Option_exports.none()),
            onSome: contend
          })
        )
      )
    )
  );
};
var acquireWorktreeLock = (target) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const { lockPath, branch, worktreePath } = target;
  yield* fs.makeDirectory(dirname(lockPath), { recursive: true });
  const now = yield* DateTime_exports.now;
  const json = yield* Schema_exports.encode(LockData)({
    pid: process.pid,
    branch,
    acquiredAt: DateTime_exports.formatIso(now)
  }).pipe(
    Effect_exports.mapError(
      (e) => new WorktreeError({ message: `Bad lock: ${e.message}` })
    )
  );
  const content = `${json}
`;
  const once2 = attempt3(fs, { lockPath, content, worktreePath });
  for (const _ of [1, 2, 3]) {
    const held = yield* once2;
    if (Option_exports.isSome(held)) {
      return held.value;
    }
  }
  return yield* new WorktreeError({
    message: `Could not take the worktree lock at ${lockPath}: other runs kept taking it. Try again.`
  });
}).pipe(
  Effect_exports.catchTags({
    SystemError: (e) => Effect_exports.fail(lockFailure(target.lockPath, e)),
    BadArgument: (e) => Effect_exports.fail(lockFailure(target.lockPath, e))
  })
);
var lockFailure = (lockPath, e) => new WorktreeError({
  message: `Could not take the worktree lock at ${lockPath}: ${e.message}`
});
var worktreeKey = (worktreePath) => resolve(worktreePath);
var recordWorktreeLock = (worktreePath, lock) => {
  heldByWorktree.set(worktreeKey(worktreePath), lock);
};
var releaseWorktreeLock = (worktreePath) => Effect_exports.suspend(() => {
  const key = worktreeKey(worktreePath);
  const lock = heldByWorktree.get(key);
  if (lock === void 0) {
    return Effect_exports.void;
  }
  heldByWorktree.delete(key);
  return lock.release;
});
var pruneEntry = (fs, entryPath) => {
  if (entryPath.endsWith(".lock")) {
    return readLock(fs, entryPath).pipe(
      Effect_exports.flatMap(
        (raw) => Option_exports.isSome(raw) && Option_exports.isNone(liveOwner(entryPath, raw.value)) ? removeIfUnchanged(fs, entryPath, raw.value) : Effect_exports.void
      )
    );
  }
  const pid = tempFilePid(entryPath);
  return pid !== void 0 && pid !== process.pid && !isProcessAlive(pid) ? fs.remove(entryPath) : Effect_exports.void;
};
var pruneStaleLocks = (repoDir) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const locksDir = join(repoDir, ".sandcastle", "locks");
  const entries = yield* fs.readDirectory(locksDir).pipe(Effect_exports.orElseSucceed(() => []));
  yield* Effect_exports.forEach(
    entries,
    (entry) => pruneEntry(fs, join(locksDir, entry)).pipe(Effect_exports.ignore),
    { discard: true }
  );
});

// src/WorktreeManager.ts
var DEFAULT_WORKTREE_CREATION_MS = 3e4;
var MAX_REUSE_FETCH_MS = 1e4;
var reuseFetchLimitMs = (stepMs) => Math.min(MAX_REUSE_FETCH_MS, Math.floor(stepMs / 3));
var NO_CONFIG_LOCK_FLAGS = [
  "-c",
  "branch.autoSetupMerge=false",
  "-c",
  "push.autoSetupRemote=false"
];
var pad = (n) => String(n).padStart(2, "0");
var formatTimestamp = (date) => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
var randomBranchSuffix = () => randomBytes(3).toString("hex");
var sanitizeName = (name) => name.toLowerCase().replaceAll(/[^a-z0-9]/gu, (char) => "-".repeat(char.length));
var execGit = (args, cwd, options) => hostGit(args, cwd, options).pipe(
  Effect_exports.mapError((e) => new WorktreeError({ message: e.message }))
);
var generateTempBranchName = (name) => {
  const ts = formatTimestamp(/* @__PURE__ */ new Date());
  const suffix = randomBranchSuffix();
  if (name !== void 0 && name !== "") {
    return `sandcastle/${sanitizeName(name)}/${ts}-${suffix}`;
  }
  return `sandcastle/${ts}-${suffix}`;
};
var getCurrentBranch = (repoDir) => execGit(["rev-parse", "--abbrev-ref", "HEAD"], repoDir).pipe(
  Effect_exports.map((output) => output.trim())
);
var normalizePath = (p) => p.replaceAll("\\", "/").replace(/^[a-z]:/u, (drive) => drive.toUpperCase());
var findCollidingWorktree = (existing, branch, worktreePath) => existing.find((wt) => wt.branch === branch) ?? existing.find((wt) => normalizePath(wt.path) === normalizePath(worktreePath));
var isManagedWorktreePath = (worktreePath, worktreesDir) => normalizePath(worktreePath).startsWith(normalizePath(worktreesDir));
var isOrphanedWorktreePath = (entryPath, activeWorktreePaths) => {
  const normalizedEntry = normalizePath(entryPath);
  for (const active of activeWorktreePaths) {
    if (normalizePath(active) === normalizedEntry) {
      return false;
    }
  }
  return true;
};
var listWorktrees = (repoDir) => execGit(["worktree", "list", "--porcelain"], repoDir).pipe(
  Effect_exports.map((output) => {
    const entries = [];
    let currentPath = null;
    let currentBranch = null;
    for (const line of output.split("\n")) {
      if (line.startsWith("worktree ")) {
        if (currentPath !== null) {
          entries.push({ path: currentPath, branch: currentBranch });
        }
        currentPath = line.slice("worktree ".length).trim();
        currentBranch = null;
      } else if (line.startsWith("branch ")) {
        currentBranch = line.slice("branch refs/heads/".length).trim();
      }
    }
    if (currentPath !== null) {
      entries.push({ path: currentPath, branch: currentBranch });
    }
    return entries;
  })
);
var withWorktreeTimeout = (repoDir, operation, timeoutMs = DEFAULT_WORKTREE_CREATION_MS) => withTimeout(
  timeoutMs,
  () => new WorktreeTimeoutError({
    message: `Worktree ${operation === "create" ? "creation" : "prune"} timed out after ${timeoutMs}ms`,
    timeoutMs,
    path: repoDir,
    operation
  })
);
var headSha = (worktreePath) => execGit(["rev-parse", "HEAD"], worktreePath).pipe(
  Effect_exports.map((s) => s.trim()),
  Effect_exports.orElseSucceed(() => "")
);
var tryUnlockedGit = (args, worktreePath, options) => Effect_exports.either(
  execGit([...NO_CONFIG_LOCK_FLAGS, ...args], worktreePath, options)
);
var gitReason = (error) => error.message.split("\n").filter((line) => !line.startsWith("hint:")).join("\n").trim();
var reportFailedFetch = (worktreePath, branch, error) => Effect_exports.gen(function* () {
  const hasOrigin = yield* execGit(
    ["remote", "get-url", "origin"],
    worktreePath
  ).pipe(
    Effect_exports.as(true),
    Effect_exports.orElseSucceed(() => false)
  );
  const reason = gitReason(error);
  if (!hasOrigin) {
    yield* Console_exports.log(
      `No origin to refresh from (reusing worktree at ${worktreePath} as-is, branch '${branch}')`
    );
  } else if (reason.includes("couldn't find remote ref")) {
    yield* Console_exports.log(
      `Branch '${branch}' is not on origin yet (reusing worktree at ${worktreePath} as-is)`
    );
  } else {
    yield* Console_exports.warn(
      `Could not fetch '${branch}' from origin, so the worktree at ${worktreePath} is reused as-is and may be behind origin/${branch}: ${reason}`
    );
  }
});
var fastForwardFromOrigin = (worktreePath, branch, fetchLimitMs) => Effect_exports.gen(function* () {
  const headRef = yield* execGit(
    ["symbolic-ref", "--quiet", "HEAD"],
    worktreePath
  ).pipe(
    Effect_exports.map((s) => s.trim()),
    Effect_exports.orElseSucceed(() => "")
  );
  if (headRef !== `refs/heads/${branch}`) {
    yield* Console_exports.log(
      `Reusing worktree at ${worktreePath} (branch '${branch}') \u2014 HEAD is not on '${branch}', skipping origin refresh`
    );
    return;
  }
  const fetchResult = yield* tryUnlockedGit(
    ["fetch", "origin", branch],
    worktreePath,
    { killAfterMs: fetchLimitMs }
  );
  if (fetchResult._tag === "Left") {
    yield* reportFailedFetch(worktreePath, branch, fetchResult.left);
    return;
  }
  const before = yield* headSha(worktreePath);
  const mergeResult = yield* tryUnlockedGit(
    ["merge", "--ff-only", `origin/${branch}`],
    worktreePath
  );
  if (mergeResult._tag === "Left") {
    yield* Console_exports.warn(
      `Branch '${branch}' has diverged from origin, so the worktree at ${worktreePath} is reused as-is, without origin/${branch}'s new commits: ${gitReason(mergeResult.left)}`
    );
    return;
  }
  const after = yield* headSha(worktreePath);
  yield* Console_exports.log(
    before && after && before !== after ? `Fast-forwarded worktree at ${worktreePath} (branch '${branch}') to origin/${branch}` : `Reusing existing worktree at ${worktreePath} (branch '${branch}')`
  );
});
var reuseCollidingWorktree = (collision, branch, target) => Effect_exports.gen(function* () {
  if (isManagedWorktreePath(collision.path, target.worktreesDir)) {
    const dirty = yield* hasUncommittedChanges(collision.path);
    yield* dirty ? Console_exports.warn(
      `Reusing worktree at ${collision.path} (branch '${branch}') \u2014 worktree has uncommitted changes`
    ) : fastForwardFromOrigin(collision.path, branch, target.fetchLimitMs);
    return { path: normalize(collision.path), branch };
  }
  return yield* new WorktreeError({
    message: `Branch '${branch}' is already checked out in worktree at '${collision.path}'. Sandcastle's branch and merge-to-head strategies run the agent in a git worktree under .sandcastle/worktrees/, and git refuses to check out the same branch in two worktrees at once (HEAD would become ambiguous). Pick a different branch, or switch the main working tree to a different branch before re-running.`
  });
});
var addBranchWorktree = (repoDir, worktreePath, target) => execGit(
  [...NO_CONFIG_LOCK_FLAGS, "worktree", "add", worktreePath, target.branch],
  repoDir
).pipe(
  Effect_exports.catchAll((e) => {
    if (e.message.includes("invalid reference")) {
      return execGit(
        [
          ...NO_CONFIG_LOCK_FLAGS,
          "worktree",
          "add",
          "-b",
          target.branch,
          worktreePath,
          target.baseBranch ?? "HEAD"
        ],
        repoDir
      );
    }
    return Effect_exports.fail(e);
  })
);
var folderTakenError = (branch, path, holder) => new WorktreeError({
  message: `Branch '${branch}' needs the worktree at '${normalize(path)}', but branch '${holder}' is checked out there. Worktree folders replace "/" with "-", so the two branches map to the same folder. Pick a branch name that maps to a different folder, or remove that worktree first.`
});
var addOrReuseBranchWorktree = (repoDir, worktreePath, target) => Effect_exports.gen(function* () {
  const { branch } = target;
  const existing = yield* listWorktrees(repoDir);
  const collision = findCollidingWorktree(existing, branch, worktreePath);
  if (collision) {
    const holder = collision.branch;
    if (holder !== null && holder !== branch) {
      return yield* folderTakenError(branch, collision.path, holder);
    }
    return yield* reuseCollidingWorktree(collision, branch, target);
  }
  yield* addBranchWorktree(repoDir, worktreePath, target);
  return { path: worktreePath, branch };
});
var lockedBranchWorktree = (repoDir, worktreePath, target) => Effect_exports.gen(function* () {
  const lock = yield* acquireWorktreeLock({
    lockPath: lockPathFor(repoDir, basename(worktreePath)),
    branch: target.branch,
    worktreePath
  });
  const info = yield* addOrReuseBranchWorktree(
    repoDir,
    worktreePath,
    target
  ).pipe(Effect_exports.onError(() => lock.release));
  recordWorktreeLock(info.path, lock);
  return info;
});
var addTempBranchWorktree = (repoDir, worktreePath, branch) => execGit(
  [
    ...NO_CONFIG_LOCK_FLAGS,
    "worktree",
    "add",
    "-b",
    branch,
    worktreePath,
    "HEAD"
  ],
  repoDir
).pipe(
  Effect_exports.catchAll((e) => {
    if (e.message.includes("already checked out") || e.message.includes("already exists")) {
      return Effect_exports.fail(
        new WorktreeError({
          message: `Branch '${branch}' is already checked out in another worktree. Use a different branch name, or wait for the other run to finish.`
        })
      );
    }
    return Effect_exports.fail(e);
  })
);
var create = (repoDir, opts) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const worktreesDir = join(repoDir, ".sandcastle", "worktrees");
  yield* fs.makeDirectory(worktreesDir, { recursive: true }).pipe(Effect_exports.mapError((e) => new WorktreeError({ message: e.message })));
  yield* checkedAdminRoot(repoDir);
  const explicitBranch = opts?.branch;
  const hasExplicitBranch = explicitBranch !== void 0 && explicitBranch !== "";
  const branch = hasExplicitBranch ? explicitBranch : opts?.tempBranch ?? generateTempBranchName(opts?.name);
  const worktreePath = join(worktreesDir, branch.replaceAll("/", "-"));
  if (hasExplicitBranch) {
    return yield* lockedBranchWorktree(repoDir, worktreePath, {
      branch,
      baseBranch: opts?.baseBranch,
      worktreesDir,
      fetchLimitMs: reuseFetchLimitMs(
        opts?.timeoutMs ?? DEFAULT_WORKTREE_CREATION_MS
      )
    });
  }
  yield* addTempBranchWorktree(repoDir, worktreePath, branch);
  return { path: worktreePath, branch };
}).pipe(withWorktreeTimeout(repoDir, "create", opts?.timeoutMs));
var hasUncommittedChanges = (worktreePath) => execGit(["status", "--porcelain"], worktreePath).pipe(
  Effect_exports.map((output) => output.trim().length > 0)
);
var checkWorktreeChanges = (worktreePath) => hasUncommittedChanges(worktreePath).pipe(
  Effect_exports.map((dirty) => dirty ? "dirty" : "clean"),
  Effect_exports.catchAll(
    (error) => Console_exports.warn(
      `Could not check worktree for uncommitted changes (${error.message}); preserved at ${worktreePath}`
    ).pipe(Effect_exports.as("unknown"))
  )
);
var release = (worktreePath) => releaseWorktreeLock(worktreePath);
var remove = (worktreePath) => removeWorktreeAndSubmodules(normalize(worktreePath));
var deleteTempBranchIfUnused = (repoDir, branch) => Effect_exports.gen(function* () {
  const ref = `refs/heads/${branch}`;
  const exists = yield* execGit(
    ["show-ref", "--verify", "--quiet", ref],
    repoDir
  ).pipe(
    Effect_exports.as(true),
    Effect_exports.catchAll(() => Effect_exports.succeed(false))
  );
  if (!exists) {
    return { unmergedCommits: 0 };
  }
  const count = yield* execGit(
    // `--exclude` patterns for `--branches` are matched without `refs/heads/`.
    [
      "rev-list",
      "--count",
      ref,
      "--not",
      `--exclude=${branch}`,
      "--branches"
    ],
    repoDir
  );
  const unmergedCommits = Number.parseInt(count.trim(), 10) || 0;
  if (unmergedCommits > 0) {
    return { unmergedCommits };
  }
  yield* execGit(["branch", "-D", branch], repoDir);
  return { unmergedCommits: 0 };
});
var readEntriesIfPresent = (fs, dir) => fs.readDirectory(dir).pipe(
  Effect_exports.map((es) => es),
  Effect_exports.catchSome(
    (e) => e._tag === "SystemError" && e.reason === "NotFound" ? Option_exports.some(Effect_exports.succeed(null)) : Option_exports.none()
  ),
  Effect_exports.mapError((e) => new WorktreeError({ message: e.message }))
);
var listActiveWorktreePaths = (repoDir) => execGit(["worktree", "list", "--porcelain"], repoDir).pipe(
  Effect_exports.map(
    (worktreeList) => new Set(
      worktreeList.split("\n").filter((line) => line.startsWith("worktree ")).map((line) => line.slice("worktree ".length).trim())
    )
  )
);
var pruneStale = (repoDir, opts) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  yield* pruneRecordsAndSubmodules(repoDir);
  yield* pruneStaleLocks(repoDir);
  const worktreesDir = join(repoDir, ".sandcastle", "worktrees");
  const entries = yield* readEntriesIfPresent(fs, worktreesDir);
  if (entries === null) {
    return;
  }
  const realWorktreesDir = yield* realPathOrSelf(worktreesDir);
  const activeWorktreePaths = yield* listActiveWorktreePaths(repoDir);
  const deletable = yield* orphanDeletable(repoDir);
  for (const entry of entries) {
    const entryPath = join(realWorktreesDir, entry);
    const isDir = yield* fs.stat(entryPath).pipe(
      Effect_exports.map((s) => s.type === "Directory"),
      Effect_exports.catchAll(() => Effect_exports.succeed(false))
    );
    if (isDir && isOrphanedWorktreePath(entryPath, activeWorktreePaths) && (yield* deletable(entryPath))) {
      yield* removeOrphan(entryPath);
    }
  }
}).pipe(withWorktreeTimeout(repoDir, "prune", opts?.timeoutMs));
var COPY_TO_WORKTREE_TIMEOUT_MS = 18e4;
var getCopyOnWriteFlags = (platform) => platform === "darwin" ? ["-cR"] : ["-R", "--reflink=auto"];
var createDir = (dir, relativePath) => Effect_exports.tryPromise({
  try: () => mkdir(dir, { recursive: true }),
  catch: (e) => {
    const message = e instanceof Error ? e.message : String(e);
    return new CopyToWorktreeError({
      message: `Failed to copy ${relativePath} to worktree: ${message}`,
      path: relativePath,
      stderr: message,
      exitCode: null
    });
  }
});
var copyFailed = (relativePath, error, stderr) => new CopyToWorktreeError({
  message: `Failed to copy ${relativePath} to worktree: ${stderr || error.message}`,
  path: relativePath,
  stderr: stderr || error.message,
  exitCode: typeof error.code === "number" ? error.code : null
});
var copyPath = (copy) => Effect_exports.async((resume) => {
  const { cowFlags, cpSrc, dest, relativePath } = copy;
  let child;
  let interrupted = false;
  child = execFile("cp", [...cowFlags, cpSrc, dest], (error) => {
    if (interrupted) {
      return;
    }
    if (!error) {
      resume(Effect_exports.void);
      return;
    }
    child = execFile(
      "cp",
      ["-R", cpSrc, dest],
      (fallbackError, _, stderr) => {
        resume(
          fallbackError ? Effect_exports.fail(copyFailed(relativePath, fallbackError, stderr)) : Effect_exports.void
        );
      }
    );
  });
  return Effect_exports.sync(() => {
    interrupted = true;
    child.kill("SIGKILL");
  });
});
var copyToWorktree = (paths, hostRepoDir, worktreePath, timeoutMs) => {
  const effectiveTimeout = timeoutMs ?? COPY_TO_WORKTREE_TIMEOUT_MS;
  return Effect_exports.gen(function* () {
    const cowFlags = getCopyOnWriteFlags(process.platform);
    for (const relativePath of paths) {
      const src = join(hostRepoDir, relativePath);
      const srcStats = yield* Effect_exports.promise(
        () => stat(src).catch(() => void 0)
      );
      if (srcStats === void 0) {
        continue;
      }
      const dest = join(worktreePath, relativePath);
      const isDirectory = srcStats.isDirectory();
      const dirToCreate = isDirectory ? dest : dirname(dest);
      const cpSrc = isDirectory ? `${src}${sep}.` : src;
      yield* createDir(dirToCreate, relativePath);
      yield* copyPath({ cowFlags, cpSrc, dest, relativePath });
    }
  }).pipe(
    withTimeout(
      effectiveTimeout,
      () => new CopyToWorktreeTimeoutError({
        message: `Copying files to worktree timed out after ${effectiveTimeout}ms`,
        timeoutMs: effectiveTimeout,
        paths
      })
    )
  );
};

// src/sandboxSetup.ts
var HOOK_TIMEOUT_MS = 6e4;
var GIT_SETUP_MAX_RETRIES = 2;
var GIT_SETUP_RETRY_DELAY_MS = 250;
var TRANSIENT_EXEC_EXIT_CODES = /* @__PURE__ */ new Set([126, 137]);
var isTransientExecError = (err) => err._tag === "ExecError" && err.exitCode !== void 0 && TRANSIENT_EXEC_EXIT_CODES.has(err.exitCode);
var execOk = (sandbox, command, options) => Effect_exports.flatMap(
  sandbox.exec(command, options),
  (result) => result.exitCode === 0 ? Effect_exports.succeed(result) : Effect_exports.fail(
    new ExecError({
      command,
      exitCode: result.exitCode,
      message: `Command failed (exit ${result.exitCode}): ${command}
${result.stderr}`
    })
  )
);
var execOkWithGitTimeout = (target, command, options) => execOk(target.sandbox, command, options).pipe(
  withTimeout(
    target.timeoutMs,
    () => new GitSetupTimeoutError({
      message: `Git command timed out after ${target.timeoutMs}ms: ${command}`,
      timeoutMs: target.timeoutMs,
      command
    })
  ),
  // Each attempt is bounded by its own timeout (above); retry only transient
  // exec races, so a genuine git error or a hung exec still fails fast.
  Effect_exports.retry({
    while: isTransientExecError,
    times: GIT_SETUP_MAX_RETRIES,
    schedule: Schedule_exports.spaced(Duration_exports.millis(GIT_SETUP_RETRY_DELAY_MS))
  })
);
var escapeDoubleQuotes = (value) => value.replaceAll('"', String.raw`\"`);
var setUpSandboxGit = (setup) => Effect_exports.gen(function* () {
  const target = {
    sandbox: setup.sandbox,
    timeoutMs: setup.gitSetupTimeoutMs
  };
  const { name, email } = setup.identity;
  yield* execOkWithGitTimeout(
    target,
    `git config --global --add safe.directory "${setup.sandboxRepoDir}"`
  );
  if (name) {
    yield* execOkWithGitTimeout(
      target,
      `git config --global user.name "${escapeDoubleQuotes(name)}"`
    );
  }
  if (email) {
    yield* execOkWithGitTimeout(
      target,
      `git config --global user.email "${escapeDoubleQuotes(email)}"`
    );
  }
  const head = yield* execOkWithGitTimeout(
    target,
    "git rev-parse --abbrev-ref HEAD",
    { cwd: setup.sandboxRepoDir }
  );
  return head.stdout.trim();
});
var runHostHook = (hook, cwd, signal) => {
  const timeout = hook.timeoutMs ?? HOOK_TIMEOUT_MS;
  return Effect_exports.tryPromise({
    try: (effectSignal) => execHostShell(hook.command, {
      cwd,
      signals: [signal, effectSignal]
    }),
    catch: (err) => new ExecError({
      command: hook.command,
      message: `Host hook failed: ${hook.command}
${err instanceof Error ? err.message : String(err)}`
    })
  }).pipe(
    withTimeout(
      timeout,
      () => new HookTimeoutError({
        message: `Host hook '${hook.command}' timed out after ${timeout}ms`,
        timeoutMs: timeout,
        command: hook.command
      })
    )
  );
};
var abortError = (signal) => new ExecError({
  command: "abort",
  message: `Aborted: ${signal.reason}`
});
var raceAbort = (signal) => Effect_exports.gen(function* () {
  const aborted = yield* Deferred_exports.make();
  if (signal.aborted) {
    yield* Deferred_exports.fail(aborted, abortError(signal));
    return { aborted };
  }
  const runFork = Runtime_exports.runFork(yield* Effect_exports.runtime());
  const onAbort = () => {
    runFork(Deferred_exports.fail(aborted, abortError(signal)));
  };
  signal.addEventListener("abort", onAbort, { once: true });
  return {
    aborted,
    cleanup: () => {
      signal.removeEventListener("abort", onAbort);
    }
  };
});
var runSandboxHook = (hook, target) => {
  const timeout = hook.timeoutMs ?? HOOK_TIMEOUT_MS;
  return Effect_exports.raceFirst(
    execOk(target.sandbox, hook.command, {
      cwd: target.sandboxRepoDir,
      sudo: hook.sudo
    }).pipe(
      withTimeout(
        timeout,
        () => new HookTimeoutError({
          message: `Hook '${hook.command}' timed out after ${timeout}ms`,
          timeoutMs: timeout,
          command: hook.command
        })
      )
    ),
    Deferred_exports.await(target.aborted)
  );
};
var runOnSandboxReadyHooks = (hooks) => Effect_exports.gen(function* () {
  const { aborted, cleanup } = yield* raceAbort(hooks.signal);
  const target = {
    sandbox: hooks.sandbox,
    sandboxRepoDir: hooks.sandboxRepoDir,
    aborted
  };
  const all = [
    ...hooks.sandboxHooks.map((hook) => runSandboxHook(hook, target)),
    ...hooks.hostHooks.map(
      (hook) => runHostHook(hook, hooks.hostWorktreePath, hooks.signal)
    )
  ];
  const runAll = all.length > 0 ? Effect_exports.all(all, { concurrency: "unbounded" }) : Effect_exports.void;
  yield* runAll.pipe(Effect_exports.ensuring(Effect_exports.sync(() => cleanup?.())));
});

// src/RecoveryMessage.ts
var stepsWithChanges = (input) => {
  const steps = [
    { key: "commits", label: "committed changes", has: input.hasCommits },
    { key: "diff", label: "uncommitted changes", has: input.hasDiff },
    { key: "untracked", label: "untracked files", has: input.hasUntracked }
  ];
  return steps.filter((step) => step.has);
};
var gitAmResolution = (remaining) => [
  "Resolve conflicts, then continue with:",
  `  git am --continue`,
  ...remaining.length > 0 ? [
    "",
    "After all commits are applied, run the remaining steps:",
    formatCommandBlock(remaining)
  ] : []
];
var applyResolution = (remaining) => remaining.length > 0 ? ["Run the remaining steps:", formatCommandBlock(remaining)] : [];
var buildRecoveryMessage = (input) => {
  const { patchDir, failedStep, branch } = input;
  const hasBranch = branch !== void 0 && branch !== "";
  const cmdPatchDir = hasBranch ? `../../${patchDir}` : patchDir;
  const steps = stepsWithChanges(input);
  const failedIndex = steps.findIndex((s) => s.key === failedStep);
  const failedStepInfo = steps[failedIndex];
  if (failedStepInfo === void 0) {
    throw new Error(
      `Recovery step "${failedStep}" failed, but it had no changes to apply.`
    );
  }
  const preamble = hasBranch ? [
    "Set up worktree, then resolve:",
    formatCommandBlock([
      `git worktree add .sandcastle/worktree ${branch}`,
      `cd .sandcastle/worktree`
    ]),
    ""
  ] : [];
  const resolution = failedStep === "commits" ? gitAmResolution(
    buildRemainingCommands(cmdPatchDir, steps.slice(failedIndex + 1))
  ) : applyResolution(
    buildRemainingCommands(cmdPatchDir, steps.slice(failedIndex))
  );
  return [
    `Patch application failed at step ${failedIndex + 1} (${failedStepInfo.label}).`,
    "",
    ...preamble,
    ...resolution
  ].join("\n");
};
var buildRemainingCommands = (patchDir, steps) => {
  const commands = [];
  for (const step of steps) {
    if (!step.has) {
      continue;
    }
    if (step.key === "commits") {
      commands.push(`git am --3way ${patchDir}/*.patch`);
    } else if (step.key === "diff") {
      commands.push(`git apply ${patchDir}/changes.patch`);
    } else if (step.key === "untracked") {
      commands.push(`cp -r ${patchDir}/untracked/* .`);
    }
  }
  return commands;
};
var formatCommandBlock = (commands) => {
  if (commands.length === 1) {
    return `  ${commands[0]}`;
  }
  return commands.map((cmd, i) => i < commands.length - 1 ? `  ${cmd} && \\` : `  ${cmd}`).join("\n");
};
var refusal2 = (path, reason) => new SyncOutPathError({
  message: `Refusing to sync ${JSON.stringify(path)} out of the sandbox: ${reason}`,
  path
});
var isGitSegment = (segment) => segment.toLowerCase().replace(/[. ]+$/u, "") === ".git";
var isAbsoluteAnywhere = (p) => posix.isAbsolute(p) || win32.isAbsolute(p) || /^[a-z]:/iu.test(p);

// src/patchFileChanges.ts
var newChange = () => ({
  symlink: false,
  modeOnly: false,
  binary: false,
  deleted: false,
  path: void 0,
  oldPath: void 0,
  from: void 0,
  inHunk: false,
  newLines: []
});
var C_ESCAPES = {
  a: "\x07",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "	",
  v: "\v"
};
var unquote = (raw) => {
  if (raw.length < 2 || !raw.startsWith('"') || !raw.endsWith('"')) {
    return raw;
  }
  const latin1 = raw.slice(1, -1).replaceAll(
    /\\(?<escaped>[0-7]{3}|.)/gu,
    (_match, escaped) => /^[0-7]{3}$/u.test(escaped) ? String.fromCodePoint(Number.parseInt(escaped, 8)) : C_ESCAPES[escaped] ?? escaped
  );
  return Buffer.from(latin1, "latin1").toString("utf8");
};
var stripPrefix = (raw) => {
  const path = unquote(raw.trim());
  const slash = path.indexOf("/");
  return slash === -1 ? path : path.slice(slash + 1);
};
var named = (match) => match.groups?.["p"] ?? "";
var HEADER_RULES = [
  [
    /^new file mode 120000$/u,
    (c) => {
      c.symlink = true;
    }
  ],
  [
    /^new mode 120000$/u,
    (c) => {
      c.symlink = true;
      c.modeOnly = true;
    }
  ],
  [
    /^index [0-9a-f]+\.\.[0-9a-f]+ 120000$/u,
    (c) => {
      c.symlink = true;
    }
  ],
  [
    /^deleted file mode /u,
    (c) => {
      c.deleted = true;
    }
  ],
  [
    /^\+\+\+ (?<p>.*)$/u,
    (c, m) => {
      const raw = named(m);
      if (raw.trim() === "/dev/null") {
        c.deleted = true;
      } else {
        c.path = stripPrefix(raw);
      }
    }
  ],
  [
    /^--- (?<p>.*)$/u,
    (c, m) => {
      const raw = named(m);
      c.oldPath = raw.trim() === "/dev/null" ? void 0 : stripPrefix(raw);
    }
  ],
  [
    /^(?:rename|copy) to (?<p>.*)$/u,
    (c, m) => {
      c.path = unquote(named(m));
    }
  ],
  [
    /^(?:rename|copy) from (?<p>.*)$/u,
    (c, m) => {
      c.from = unquote(named(m));
    }
  ],
  [
    /^(?:GIT binary patch$|Binary files )/u,
    (c) => {
      c.binary = true;
    }
  ],
  [
    /^@@/u,
    (c) => {
      c.inHunk = true;
      c.modeOnly = false;
    }
  ]
];
var applyHeaderLine = (change, line) => {
  for (const [pattern, apply] of HEADER_RULES) {
    const match = pattern.exec(line);
    if (match !== null) {
      apply(change, match);
      return;
    }
  }
};
var applyHunkLine = (change, line) => {
  if (/^[+ ]/u.test(line)) {
    change.newLines.push(line.slice(1));
  }
  return /^(?:[+\- \\]|@@)/u.test(line);
};
var parsePatch = (patch) => {
  const changes = [];
  let current;
  for (const raw of patch.split("\n")) {
    const line = raw.replace(/\r$/u, "");
    if (line.startsWith("diff --git ")) {
      current = newChange();
      changes.push(current);
    } else if (current !== void 0) {
      const stillInHunk = current.inHunk && applyHunkLine(current, line);
      if (!stillInHunk) {
        current.inHunk = false;
        applyHeaderLine(current, line);
      }
    }
  }
  return changes;
};

// src/syncOutPatchSymlinks.ts
var checkSymlinkTarget = (linkPath, target) => {
  if (target === "" || target.includes("\0")) {
    return Effect_exports.fail(refusal2(linkPath, "it is a symlink with no target"));
  }
  if (isAbsoluteAnywhere(target)) {
    return Effect_exports.fail(refusal2(linkPath, `it is a symlink to ${target}`));
  }
  const resolved = posix.normalize(
    posix.join(posix.dirname(linkPath), target.replaceAll("\\", "/"))
  );
  if (resolved === ".." || resolved.startsWith("../")) {
    return Effect_exports.fail(
      refusal2(linkPath, `it is a symlink to ${target}, outside the worktree`)
    );
  }
  return resolved.split("/").some((segment) => isGitSegment(segment)) ? Effect_exports.fail(refusal2(linkPath, `it is a symlink to ${target}, in .git`)) : Effect_exports.void;
};
var targetOf = (change, symlinkAt) => {
  if (change.newLines.length > 0) {
    return Effect_exports.succeed(
      change.newLines.length === 1 ? Option_exports.fromNullable(change.newLines[0]) : Option_exports.none()
    );
  }
  return change.from === void 0 ? Effect_exports.succeed(Option_exports.none()) : symlinkAt(change.from);
};
var checkChange = (change, path, symlinkAt) => Effect_exports.gen(function* () {
  const keepsType = !change.symlink && change.newLines.length === 0;
  if (!change.symlink && !(keepsType && change.from !== void 0)) {
    return Option_exports.none();
  }
  if (change.binary || change.modeOnly) {
    return yield* refusal2(path, "a symlink whose target can't be checked");
  }
  const target = yield* targetOf(change, symlinkAt);
  if (Option_exports.isNone(target)) {
    return change.symlink ? yield* refusal2(path, "a symlink whose target can't be checked") : Option_exports.none();
  }
  yield* checkSymlinkTarget(path, target.value);
  return target;
});
var checkPatchSymlinks = (patches, hostSymlinkAt2) => Effect_exports.gen(function* () {
  const made = /* @__PURE__ */ new Map();
  const symlinkAt = (relPath) => Option_exports.match(Option_exports.fromNullable(made.get(relPath)), {
    onNone: () => hostSymlinkAt2(relPath),
    onSome: (known) => Effect_exports.succeed(known)
  });
  for (const change of patches.flatMap((patch) => parsePatch(patch))) {
    const path = change.deleted ? change.path ?? change.oldPath : change.path;
    if (path === void 0) {
      if (change.symlink) {
        return yield* refusal2("(unknown)", "a symlink with no path");
      }
      continue;
    }
    made.set(
      path,
      change.deleted ? Option_exports.none() : yield* checkChange(change, path, symlinkAt)
    );
  }
});
var checkPatchFileSymlinks = (paths, hostSymlinkAt2) => Effect_exports.gen(function* () {
  const patches = yield* Effect_exports.all(
    paths.map(
      (path) => Effect_exports.async((resume) => {
        readFile(path, "utf8", (error, text) => {
          resume(
            error === null ? Effect_exports.succeed(text) : Effect_exports.fail(refusal2(path, "the patch can't be read"))
          );
        });
      })
    )
  );
  yield* checkPatchSymlinks(patches, hostSymlinkAt2);
});

// src/syncOutPaths.ts
var splitSegments = (path) => path.split(/[\\/]/u).filter((segment) => segment !== "" && segment !== ".");
var relativePathProblem = (path, segments) => {
  if (path.includes("\0")) {
    return "it contains a NUL byte";
  }
  if (isAbsoluteAnywhere(path)) {
    return "it is an absolute path";
  }
  if (segments.includes("..")) {
    return "it has a '..' segment";
  }
  if (segments.some((segment) => isGitSegment(segment))) {
    return "it is inside .git";
  }
  return segments.length === 0 ? "it is empty" : void 0;
};
var checkRelativePath = (path) => {
  const segments = splitSegments(path);
  const problem = relativePathProblem(path, segments);
  return problem === void 0 ? Effect_exports.succeed(segments) : Effect_exports.fail(refusal2(path, problem));
};
var checkPatchName = (name) => /[\\/\0]/u.test(name) || name === "." || name === ".." || name === "" ? Effect_exports.fail(refusal2(name, "a patch name must be a single file name")) : Effect_exports.succeed(name);
var attempt4 = (call) => Effect_exports.async((resume) => {
  call((error, value) => {
    resume(
      Effect_exports.succeed(error === null ? Option_exports.some(value) : Option_exports.none())
    );
  });
});
var lstatOf = (p) => attempt4((done) => {
  lstat(p, done);
});
var realPathOf2 = (p) => attempt4((done) => {
  hostRealpath(p, done);
});
var readLinkOf = (p) => attempt4((done) => {
  readlink(p, done);
});
var realRootOf = (dir) => realPathOf2(dir).pipe(
  Effect_exports.flatMap(
    (real) => Option_exports.isSome(real) ? Effect_exports.succeed(real.value) : Effect_exports.fail(refusal2(dir, "the host worktree can't be resolved"))
  )
);
var deepestExisting = (root, segments) => Effect_exports.gen(function* () {
  for (let depth = segments.length; depth > 0; depth--) {
    const candidate = join(root, ...segments.slice(0, depth));
    if (Option_exports.isSome(yield* lstatOf(candidate))) {
      return Option_exports.some(candidate);
    }
  }
  return Option_exports.none();
});
var isOutside = (rel) => rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
var checkResolvesInside = (realRoot, relPath, existing) => Effect_exports.gen(function* () {
  const real = yield* realPathOf2(existing);
  if (Option_exports.isNone(real)) {
    return yield* refusal2(relPath, `${existing} is a symlink to nowhere`);
  }
  const rel = relative(realRoot, real.value);
  if (isOutside(rel)) {
    return yield* refusal2(relPath, `${existing} leads outside the worktree`);
  }
  if (splitSegments(rel).some((segment) => isGitSegment(segment))) {
    return yield* refusal2(relPath, `${existing} leads inside .git`);
  }
});
var resolveHostDestination = (realRoot, relPath) => Effect_exports.gen(function* () {
  const segments = yield* checkRelativePath(relPath);
  const existing = yield* deepestExisting(realRoot, segments);
  if (Option_exports.isSome(existing)) {
    yield* checkResolvesInside(realRoot, relPath, existing.value);
  }
  return join(realRoot, ...segments);
});
var checkStagedFile = (staged, relPath) => lstatOf(staged).pipe(
  Effect_exports.flatMap(
    (stat5) => Option_exports.isSome(stat5) && stat5.value.isFile() ? Effect_exports.void : Effect_exports.fail(refusal2(relPath, "it is not a regular file"))
  )
);
var hostSymlinkAt = (realRoot) => (relPath) => Effect_exports.gen(function* () {
  const p = join(realRoot, ...splitSegments(relPath));
  const stat5 = yield* lstatOf(p);
  return Option_exports.isSome(stat5) && stat5.value.isSymbolicLink() ? yield* readLinkOf(p) : Option_exports.none();
});

// src/syncOutExec.ts
var execHostGit = (args, cwd) => hostGit(args, cwd).pipe(
  Effect_exports.mapError(
    (e) => new SyncError({
      message: `Host command failed: git ${args.join(" ")}
${e.message}`
    })
  )
);
var execOk2 = (handle, command, options) => Effect_exports.tryPromise({
  try: () => handle.exec(command, options),
  catch: (e) => new SyncError({
    message: `Sandbox exec failed: ${command}
${e instanceof Error ? e.message : String(e)}`
  })
}).pipe(
  Effect_exports.flatMap(
    (result) => result.exitCode === 0 ? Effect_exports.succeed(result) : Effect_exports.fail(
      new SyncError({
        message: `Sandbox command failed (exit ${result.exitCode}): ${command}
${result.stderr}`
      })
    )
  )
);
var execSandbox = (handle, command, options) => Effect_exports.tryPromise({
  try: () => handle.exec(command, options),
  catch: (e) => new SyncError({
    message: `Sandbox exec failed: ${command}
${e instanceof Error ? e.message : String(e)}`
  })
});

// src/syncOutInspect.ts
var SYNC_BASE_REF = "refs/sandcastle/sync-base";
var countCommitsToSync = (sandbox, cwd, hostHead) => Effect_exports.gen(function* () {
  const baseResult = yield* sandbox.exec(`git rev-parse --verify --quiet ${SYNC_BASE_REF}`, { cwd }).pipe(
    Effect_exports.catchAll(
      () => Effect_exports.succeed({
        stdout: "",
        stderr: "",
        exitCode: 1
      })
    )
  );
  const base = baseResult.exitCode === 0 && baseResult.stdout.trim().length > 0 ? baseResult.stdout.trim() : hostHead;
  const countResult = yield* sandbox.exec(`git rev-list "${base}..HEAD" --count`, { cwd }).pipe(
    Effect_exports.catchAll(
      () => Effect_exports.succeed({
        stdout: "0",
        stderr: "",
        exitCode: 1
      })
    )
  );
  if (countResult.exitCode !== 0) {
    return 0;
  }
  const parsed = Number(countResult.stdout.trim());
  return Number.isInteger(parsed) ? parsed : 0;
});
var readSyncBase = (handle, hostHead) => execSandbox(handle, `git rev-parse --verify --quiet ${SYNC_BASE_REF}`, {
  cwd: handle.worktreePath
}).pipe(
  Effect_exports.map(
    (result) => result.exitCode === 0 && result.stdout.trim().length > 0 ? result.stdout.trim() : hostHead
  )
);
var listUntracked = (handle) => execSandbox(handle, "git ls-files --others --exclude-standard", {
  cwd: handle.worktreePath
}).pipe(
  Effect_exports.map(
    (result) => result.exitCode === 0 && result.stdout.trim().length > 0 ? result.stdout.trim().split("\n").filter((f) => f.length > 0) : []
  )
);
var inspectSandbox = (hostRepoDir, handle) => Effect_exports.gen(function* () {
  const hostHead = (yield* execHostGit(
    ["rev-parse", "HEAD"],
    hostRepoDir
  )).trim();
  const sandboxHead = (yield* execOk2(handle, "git rev-parse HEAD", {
    cwd: handle.worktreePath
  })).stdout.trim();
  const base = yield* readSyncBase(handle, hostHead);
  const diffResult = yield* execSandbox(handle, "git diff HEAD", {
    cwd: handle.worktreePath
  });
  const untrackedFiles = yield* listUntracked(handle);
  return {
    base,
    sandboxHead,
    hasCommits: base !== sandboxHead,
    hasDiff: diffResult.exitCode === 0 && diffResult.stdout.trim().length > 0,
    diff: diffResult.stdout,
    hasUntracked: untrackedFiles.length > 0,
    untrackedFiles
  };
});
var isEmptyPatch = (patchPath) => Effect_exports.tryPromise({
  try: async () => {
    const info = await stat(patchPath);
    if (info.size === 0) {
      return true;
    }
    const content = await readFile$1(patchPath, "utf8");
    return !content.includes("diff --git");
  },
  catch: (e) => new SyncError({
    message: `Failed to check patch ${patchPath}: ${e instanceof Error ? e.message : String(e)}`
  })
});
var pad2 = (n) => String(n).padStart(2, "0");
var createPatchDir = (hostRepoDir) => DateTime_exports.now.pipe(
  // Local time, as the directory name has always used.
  Effect_exports.map(
    (now) => DateTime_exports.toParts(DateTime_exports.setZone(now, DateTime_exports.zoneMakeLocal()))
  ),
  Effect_exports.flatMap(
    (now) => Effect_exports.tryPromise({
      try: async () => {
        const base = `${now.year}${pad2(now.month)}${pad2(now.day)}-${pad2(now.hours)}${pad2(now.minutes)}${pad2(now.seconds)}`;
        const patchesRoot = join(hostRepoDir, ".sandcastle", "patches");
        await mkdir(patchesRoot, { recursive: true });
        const taken = new Set(await readdir(patchesRoot));
        let dirName = base;
        let counter = 0;
        while (taken.has(dirName)) {
          counter++;
          dirName = `${base}-${counter}`;
        }
        const patchDir = join(patchesRoot, dirName);
        await mkdir(patchDir, { recursive: true });
        return patchDir;
      },
      catch: (e) => new SyncError({
        message: `Failed to create patch directory: ${e instanceof Error ? e.message : String(e)}`
      })
    })
  )
);
var diffPathOf = (run) => join(run.patchDir, "changes.patch");
var stagedUntrackedPath = (run, i) => join(run.untrackedDir, ...run.untrackedSegments[i] ?? []);
var saveCommitPatches = (run) => Effect_exports.gen(function* () {
  const { handle } = run;
  const mkTempResult = yield* execOk2(
    handle,
    "mktemp -d -t sandcastle-patches-XXXXXX"
  );
  const sandboxPatchDir = mkTempResult.stdout.trim();
  const nonEmptyPatches = [];
  try {
    yield* execOk2(
      handle,
      `git format-patch "${run.changes.base}..HEAD" -o "${sandboxPatchDir}"`,
      { cwd: handle.worktreePath }
    );
    const lsResult = yield* execOk2(handle, `ls -1 "${sandboxPatchDir}"`);
    const patchNames = lsResult.stdout.trim().split("\n").filter((name) => name.length > 0);
    for (const patchName of patchNames) {
      yield* checkPatchName(patchName);
      const sandboxPatchPath = `${sandboxPatchDir}/${patchName}`;
      const hostPatchPath = join(run.patchDir, patchName);
      yield* Effect_exports.tryPromise({
        try: () => handle.copyFileOut(sandboxPatchPath, hostPatchPath),
        catch: (e) => new SyncError({
          message: `Failed to copy patch ${patchName}: ${e instanceof Error ? e.message : String(e)}`
        })
      });
      if (!(yield* isEmptyPatch(hostPatchPath))) {
        nonEmptyPatches.push(hostPatchPath);
      }
    }
  } finally {
    yield* execSandbox(handle, `rm -rf "${sandboxPatchDir}"`);
  }
  return nonEmptyPatches;
});
var saveDiff = (run) => Effect_exports.tryPromise({
  try: () => writeFile(diffPathOf(run), run.changes.diff),
  catch: (e) => new SyncError({
    message: `Failed to write diff patch: ${e instanceof Error ? e.message : String(e)}`
  })
});
var saveUntracked = (run) => Effect_exports.gen(function* () {
  for (const [i, relPath] of run.changes.untrackedFiles.entries()) {
    const sandboxFilePath = `${run.handle.worktreePath}/${relPath}`;
    const hostFilePath = stagedUntrackedPath(run, i);
    yield* Effect_exports.tryPromise({
      try: async () => {
        await mkdir(dirname(hostFilePath), { recursive: true });
        await run.handle.copyFileOut(sandboxFilePath, hostFilePath);
      },
      catch: (e) => new SyncError({
        message: `Failed to save untracked file ${relPath}: ${e instanceof Error ? e.message : String(e)}`
      })
    });
  }
});
var checkUntrackedDestinations = (run) => Effect_exports.all(
  run.changes.untrackedFiles.map(
    (relPath, i) => checkStagedFile(stagedUntrackedPath(run, i), relPath).pipe(
      Effect_exports.andThen(() => resolveHostDestination(run.realRoot, relPath))
    )
  )
);
var saveAndCheck = (run) => Effect_exports.gen(function* () {
  const { changes } = run;
  const nonEmptyPatches = changes.hasCommits ? yield* saveCommitPatches(run) : [];
  if (changes.hasDiff) {
    yield* saveDiff(run);
  }
  if (changes.hasUntracked) {
    yield* saveUntracked(run);
  }
  yield* checkUntrackedDestinations(run);
  yield* checkPatchFileSymlinks(
    [...nonEmptyPatches, ...changes.hasDiff ? [diffPathOf(run)] : []],
    hostSymlinkAt(run.realRoot)
  );
  return nonEmptyPatches;
});

// src/syncOut.ts
var removePatchDir = (hostRepoDir, patchDir) => Effect_exports.tryPromise({
  try: async () => {
    await rm(patchDir, { recursive: true, force: true });
    const patchesRoot = join(hostRepoDir, ".sandcastle", "patches");
    try {
      const remaining = await readdir(patchesRoot);
      if (remaining.length === 0) {
        await rm(patchesRoot, {
          recursive: true,
          force: true
        });
      }
    } catch {
    }
  },
  catch: () => new SyncError({ message: "Failed to clean up patch directory" })
});
var copyUntrackedToHost = (run, destinations) => Effect_exports.tryPromise({
  try: async () => {
    for (const [i, destPath] of destinations.entries()) {
      const srcPath = stagedUntrackedPath(run, i);
      await mkdir(dirname(destPath), { recursive: true });
      const content = await readFile$1(srcPath);
      await writeFile(destPath, content);
    }
  },
  catch: (e) => new SyncError({
    message: `Failed to copy untracked files: ${e instanceof Error ? e.message : String(e)}`
  })
});
var failed = (effect) => Effect_exports.either(effect).pipe(Effect_exports.map((result) => result._tag === "Left"));
var applySaved = (run, nonEmptyPatches) => Effect_exports.gen(function* () {
  const { hostRepoDir, changes } = run;
  if (nonEmptyPatches.length > 0) {
    yield* Effect_exports.either(execHostGit(["am", "--abort"], hostRepoDir));
    if (yield* failed(
      execHostGit(["am", "--3way", ...nonEmptyPatches], hostRepoDir)
    )) {
      return "commits";
    }
  }
  if (changes.hasDiff && (yield* failed(execHostGit(["apply", diffPathOf(run)], hostRepoDir)))) {
    return "diff";
  }
  if (changes.hasUntracked) {
    const destinations = yield* checkUntrackedDestinations(run);
    if (yield* failed(copyUntrackedToHost(run, destinations))) {
      return "untracked";
    }
  }
  return void 0;
});
var completeSyncOut = (run, nonEmptyPatches, failedStep) => Effect_exports.gen(function* () {
  const { changes } = run;
  if (changes.hasCommits && failedStep !== "commits") {
    yield* execOk2(
      run.handle,
      `git update-ref ${SYNC_BASE_REF} ${changes.sandboxHead}`,
      { cwd: run.handle.worktreePath }
    );
  }
  if (failedStep) {
    const msg = buildRecoveryMessage({
      patchDir: join(".sandcastle", "patches", basename(run.patchDir)),
      failedStep,
      hasCommits: nonEmptyPatches.length > 0,
      hasDiff: changes.hasDiff,
      hasUntracked: changes.hasUntracked
    });
    yield* Console_exports.error(`
${msg}`);
  } else {
    yield* removePatchDir(run.hostRepoDir, run.patchDir);
  }
});
var syncOut = (hostRepoDir, handle) => {
  let createdPatchDir;
  return Effect_exports.gen(function* () {
    const realRoot = yield* realRootOf(hostRepoDir);
    const changes = yield* inspectSandbox(hostRepoDir, handle);
    if (!changes.hasCommits && !changes.hasDiff && !changes.hasUntracked) {
      return;
    }
    const untrackedSegments = yield* Effect_exports.all(
      changes.untrackedFiles.map((relPath) => checkRelativePath(relPath))
    );
    const patchDir = yield* createPatchDir(hostRepoDir);
    createdPatchDir = patchDir;
    yield* resolveHostDestination(realRoot, relative(hostRepoDir, patchDir));
    const run = {
      hostRepoDir,
      handle,
      realRoot,
      changes,
      untrackedSegments,
      patchDir,
      untrackedDir: join(patchDir, "untracked")
    };
    const nonEmptyPatches = yield* saveAndCheck(run);
    const failedStep = yield* applySaved(run, nonEmptyPatches);
    yield* completeSyncOut(run, nonEmptyPatches, failedStep);
  }).pipe(
    // A refused path leaves nothing the sandbox wrote behind on the host.
    Effect_exports.tapError(
      (e) => e._tag === "SyncOutPathError" && createdPatchDir !== void 0 ? removePatchDir(hostRepoDir, createdPatchDir).pipe(Effect_exports.ignore) : Effect_exports.void
    )
  );
};

// src/lifecycleHostGit.ts
var readHostCurrentBranch = (options) => options.branch !== void 0 && options.branch !== "" ? Effect_exports.succeed(null) : hostGit(["rev-parse", "--abbrev-ref", "HEAD"], options.hostRepoDir).pipe(
  Effect_exports.map((stdout) => stdout.trim()),
  Effect_exports.orDie
);
var readHostIdentity = (hostRepoDir) => {
  const readIdentity = (key) => hostGit(["config", key], hostRepoDir).pipe(
    Effect_exports.map((stdout) => stdout.trim()),
    Effect_exports.orElseSucceed(() => "")
  );
  return Effect_exports.all([readIdentity("user.name"), readIdentity("user.email")], {
    concurrency: "unbounded"
  }).pipe(Effect_exports.map(([name, email]) => ({ name, email })));
};
var listCommits = (range, hostRepoDir) => hostGit(["rev-list", ...range, "--reverse"], hostRepoDir).pipe(
  Effect_exports.map((stdout) => {
    const lines = stdout.trim();
    return lines === "" ? [] : lines.split("\n").map((sha) => ({ sha }));
  })
);
var collectCommits = (range, hostRepoDir) => listCommits(range, hostRepoDir).pipe(Effect_exports.orElseSucceed(() => []));
var mergeToHost = (sourceBranch, targetBranch, hostRepoDir) => (
  // `--`: the branch name comes from the sandbox.
  hostGit(["merge", "--", sourceBranch], hostRepoDir).pipe(
    Effect_exports.asVoid,
    Effect_exports.catchAll(
      (e) => Effect_exports.gen(function* () {
        const gitOutput = [e.stdout, e.stderr].map((s) => s.trim()).filter((s) => s !== "").join("\n");
        const mergeStarted = yield* hostGit(
          ["rev-parse", "-q", "--verify", "MERGE_HEAD"],
          hostRepoDir
        ).pipe(
          Effect_exports.as(true),
          Effect_exports.orElseSucceed(() => false)
        );
        if (mergeStarted) {
          yield* hostGit(["merge", "--abort"], hostRepoDir).pipe(Effect_exports.ignore);
        }
        return yield* new SyncError({
          message: `Merge of '${sourceBranch}' onto '${targetBranch}' failed${mergeStarted ? " and was aborted" : ""}, so '${targetBranch}' is unchanged.${gitOutput === "" ? " " : `
git merge said:
${gitOutput}
`}The temporary branch '${sourceBranch}' has been preserved. To retry: git merge ${sourceBranch} (resolve any conflicts and commit), then clean up: git branch -D ${sourceBranch}`
        });
      })
    )
  )
);
var collectCommitsLogged = (range, hostRepoDir, timeoutMs) => Effect_exports.gen(function* () {
  const display = yield* Display;
  return yield* display.taskLog(
    "Collecting commits",
    () => collectCommits([range], hostRepoDir).pipe(
      withTimeout(
        timeoutMs,
        () => new CommitCollectionTimeoutError({
          message: `Commit collection timed out after ${timeoutMs}ms`,
          timeoutMs
        })
      )
    )
  );
});
var readCommitsOrUndefined = (range, hostRepoDir, timeoutMs) => Effect_exports.gen(function* () {
  const display = yield* Display;
  return yield* display.taskLog(
    "Collecting commits",
    () => listCommits([range], hostRepoDir).pipe(
      withTimeout(
        timeoutMs,
        () => new CommitCollectionTimeoutError({
          message: `Commit collection timed out after ${timeoutMs}ms`,
          timeoutMs
        })
      )
    )
  );
}).pipe(Effect_exports.orElseSucceed(() => void 0));
var mergeToHostWithTimeout = (merge) => mergeToHost(merge.tempBranch, merge.hostBranch, merge.hostRepoDir).pipe(
  withTimeout(
    merge.mergeToHostTimeoutMs,
    () => new MergeToHostTimeoutError({
      message: `Merge of '${merge.tempBranch}' to '${merge.hostBranch}' timed out after ${merge.mergeToHostTimeoutMs}ms`,
      timeoutMs: merge.mergeToHostTimeoutMs,
      sourceBranch: merge.tempBranch,
      targetBranch: merge.hostBranch
    })
  )
);
var mergeTempBranch = (merge) => Effect_exports.gen(function* () {
  const display = yield* Display;
  if (!merge.keepSourceBranch) {
    yield* execOk(merge.sandbox, "git checkout --detach", {
      cwd: merge.sandboxRepoDir
    });
  }
  if (merge.hasNewCommits) {
    yield* display.taskLog(
      `Merging to ${merge.hostBranch}`,
      () => mergeToHostWithTimeout(merge)
    );
  }
  if (!merge.keepSourceBranch) {
    yield* hostGit(
      ["branch", "-D", "--", merge.tempBranch],
      merge.hostRepoDir
    ).pipe(Effect_exports.ignore);
  }
});

// src/lifecycleSync.ts
var syncToHost = (run, baseHead) => Effect_exports.gen(function* () {
  const { applyToHost, sandboxRepoDir } = run.options;
  if (!applyToHost) {
    return;
  }
  const display = yield* Display;
  const commitCount = yield* countCommitsToSync(
    run.sandbox,
    sandboxRepoDir,
    baseHead
  );
  yield* display.taskLog(
    commitCount > 0 ? `Syncing ${commitCount} commit${commitCount === 1 ? "" : "s"} to host` : "No commits to sync out",
    () => applyToHost()
  );
});
var withCommits = (error, commits) => new AgentError({
  message: error.message,
  ...error.preservedWorktreePath === void 0 ? {} : { preservedWorktreePath: error.preservedWorktreePath },
  ...error.sessionId === void 0 ? {} : { sessionId: error.sessionId },
  ...error.sessionFilePath === void 0 ? {} : { sessionFilePath: error.sessionFilePath },
  commits
});
var attachCommits = (run, error, target) => Effect_exports.gen(function* () {
  if (!(error instanceof AgentError)) {
    return error;
  }
  const synced = yield* syncToHost(run, target.baseHead).pipe(
    Effect_exports.as(true),
    Effect_exports.catchAllCause(() => Effect_exports.succeed(false))
  );
  if (!synced) {
    return error;
  }
  const commits = yield* readCommitsOrUndefined(
    `${target.baseHead}..refs/heads/${target.targetBranch}`,
    run.options.hostRepoDir,
    run.commitCollectionTimeoutMs
  );
  return commits === void 0 ? error : withCommits(error, commits);
});
var keepCommitsOnFailure = (run, target) => (work) => work.pipe(
  Effect_exports.catchAll(
    (error) => Effect_exports.flip(attachCommits(run, error, target))
  )
);

// src/SandboxLifecycle.ts
var GIT_SETUP_TIMEOUT_MS = 1e4;
var COMMIT_COLLECTION_TIMEOUT_MS = 3e4;
var MERGE_TO_HOST_TIMEOUT_MS = 3e4;
var runHostHooks = (hooks, cwd, signal) => Effect_exports.gen(function* () {
  for (const hook of hooks) {
    yield* runHostHook(hook, cwd, signal);
  }
});
var resolveRun = (options, sandbox) => ({
  options,
  sandbox,
  // Resolve effective timeouts, falling back to the built-in defaults.
  gitSetupTimeoutMs: options.timeouts?.gitSetupMs ?? GIT_SETUP_TIMEOUT_MS,
  commitCollectionTimeoutMs: options.timeouts?.commitCollectionMs ?? COMMIT_COLLECTION_TIMEOUT_MS,
  mergeToHostTimeoutMs: options.timeouts?.mergeToHostMs ?? MERGE_TO_HOST_TIMEOUT_MS,
  signal: options.signal ?? new AbortController().signal,
  hostSideWorktreePath: options.hostWorktreePath ?? options.sandboxRepoDir
});
var setUpSandbox = (run, identity) => Effect_exports.gen(function* () {
  const display = yield* Display;
  const { sandbox, options } = run;
  const { sandboxRepoDir, hooks } = options;
  return yield* display.taskLog(
    "Setting up sandbox",
    (message) => Effect_exports.gen(function* () {
      const resolvedBranch = yield* setUpSandboxGit({
        sandbox,
        sandboxRepoDir,
        gitSetupTimeoutMs: run.gitSetupTimeoutMs,
        identity
      });
      const sandboxHooks = hooks?.sandbox?.onSandboxReady ?? [];
      const hostHooks = hooks?.host?.onSandboxReady ?? [];
      for (const hook of sandboxHooks) {
        message(hook.command);
      }
      for (const hook of hostHooks) {
        message(`[host] ${hook.command}`);
      }
      yield* runOnSandboxReadyHooks({
        sandbox,
        sandboxRepoDir,
        hostWorktreePath: run.hostSideWorktreePath,
        signal: run.signal,
        sandboxHooks,
        hostHooks
      });
      return resolvedBranch;
    })
  );
});
var mergeBack = (run, branches) => Effect_exports.gen(function* () {
  const commits = yield* collectCommitsLogged(
    `${branches.baseHead}..HEAD`,
    run.hostSideWorktreePath,
    run.commitCollectionTimeoutMs
  );
  yield* mergeTempBranch({
    sandbox: run.sandbox,
    sandboxRepoDir: run.options.sandboxRepoDir,
    hostRepoDir: run.options.hostRepoDir,
    keepSourceBranch: run.options.keepSourceBranch === true,
    mergeToHostTimeoutMs: run.mergeToHostTimeoutMs,
    hasNewCommits: commits.length > 0,
    tempBranch: branches.tempBranch,
    hostBranch: branches.hostBranch
  });
  return commits;
});
var withSandboxLifecycle = (options, sandbox, work) => Effect_exports.gen(function* () {
  const run = resolveRun(options, sandbox);
  const { sandboxRepoDir } = options;
  const hostCurrentBranch = yield* readHostCurrentBranch(options);
  const identity = yield* readHostIdentity(options.hostRepoDir);
  const resolvedBranch = yield* setUpSandbox(run, identity);
  const targetBranch = options.branch ?? resolvedBranch;
  const baseHead = yield* hostGit(
    ["rev-parse", "HEAD"],
    run.hostSideWorktreePath
  ).pipe(
    Effect_exports.map((stdout) => stdout.trim()),
    Effect_exports.orDie
  );
  const result = yield* work({ sandbox, sandboxRepoDir, baseHead }).pipe(
    keepCommitsOnFailure(run, { baseHead, targetBranch })
  );
  yield* syncToHost(run, baseHead);
  if (hostCurrentBranch === null) {
    const commits2 = yield* collectCommitsLogged(
      `${baseHead}..refs/heads/${targetBranch}`,
      options.hostRepoDir,
      run.commitCollectionTimeoutMs
    );
    return { result, branch: targetBranch, commits: commits2 };
  }
  const commits = yield* mergeBack(run, {
    baseHead,
    tempBranch: resolvedBranch,
    hostBranch: hostCurrentBranch
  });
  return { result, branch: hostCurrentBranch, commits };
});
var execHostGit2 = (args, cwd) => hostGit(args, cwd).pipe(
  Effect_exports.mapError(
    (e) => new SyncError({
      message: `Host command failed: git ${args.join(" ")}
${e.message}`
    })
  )
);
var execOk3 = (handle, command, options) => Effect_exports.tryPromise({
  try: () => handle.exec(command, options),
  catch: (e) => new SyncError({
    message: `Sandbox exec failed: ${command}
${e instanceof Error ? e.message : String(e)}`
  })
}).pipe(
  Effect_exports.flatMap(
    (result) => result.exitCode === 0 ? Effect_exports.succeed(result) : Effect_exports.fail(
      new SyncError({
        message: `Sandbox command failed (exit ${result.exitCode}): ${command}
${result.stderr}`
      })
    )
  )
);
var copyBundleIn = (handle, bundleHostPath) => Effect_exports.gen(function* () {
  const mkTempResult = yield* execOk3(
    handle,
    "mktemp -d -t sandcastle-XXXXXX"
  );
  const sandboxTmpDir = mkTempResult.stdout.trim();
  const bundleSandboxPath = `${sandboxTmpDir}/repo.bundle`;
  yield* Effect_exports.tryPromise({
    try: () => handle.copyIn(bundleHostPath, bundleSandboxPath),
    catch: (e) => new SyncError({
      message: `Failed to copy bundle into sandbox: ${e instanceof Error ? e.message : String(e)}`
    })
  });
  return { sandboxTmpDir, bundleSandboxPath };
});
var verifyHeadsMatch = (hostRepoDir, handle) => Effect_exports.gen(function* () {
  const hostHead = (yield* execHostGit2(
    ["rev-parse", "HEAD"],
    hostRepoDir
  )).trim();
  const sandboxHead = (yield* execOk3(handle, "git rev-parse HEAD", {
    cwd: handle.worktreePath
  })).stdout.trim();
  return yield* hostHead === sandboxHead ? Effect_exports.void : new SyncError({
    message: `HEAD mismatch after sync-in: host=${hostHead} sandbox=${sandboxHead}`
  });
});
var cloneViaBundle = (hostRepoDir, handle, { bundleHostPath, branch }) => Effect_exports.gen(function* () {
  yield* execHostGit2(
    ["bundle", "create", bundleHostPath, "--all"],
    hostRepoDir
  );
  const { sandboxTmpDir, bundleSandboxPath } = yield* copyBundleIn(
    handle,
    bundleHostPath
  );
  const { worktreePath } = handle;
  yield* execOk3(
    handle,
    `git clone "${bundleSandboxPath}" "${worktreePath}_clone"`
  );
  yield* execOk3(
    handle,
    `rm -rf "${worktreePath}" && mv "${worktreePath}_clone" "${worktreePath}"`
  );
  yield* execOk3(handle, `git checkout "${branch}"`, {
    cwd: worktreePath
  });
  yield* Effect_exports.tryPromise({
    try: () => handle.exec(`rm -rf "${sandboxTmpDir}"`),
    catch: () => new SyncError({ message: "Failed to clean up sandbox temp dir" })
  });
  yield* verifyHeadsMatch(hostRepoDir, handle);
});
var syncIn = (hostRepoDir, handle) => Effect_exports.gen(function* () {
  const branch = (yield* execHostGit2(
    ["rev-parse", "--abbrev-ref", "HEAD"],
    hostRepoDir
  )).trim();
  const bundleDir = yield* Effect_exports.tryPromise({
    try: () => mkdtemp(join(tmpdir(), "sandcastle-bundle-")),
    catch: (e) => new SyncError({
      message: `Failed to create temp dir: ${e instanceof Error ? e.message : String(e)}`
    })
  });
  yield* Effect_exports.ensuring(
    cloneViaBundle(hostRepoDir, handle, {
      bundleHostPath: join(bundleDir, "repo.bundle"),
      branch
    }),
    // Clean up host-side bundle temp dir (runs regardless of success/failure)
    Effect_exports.promise(() => rm(bundleDir, { recursive: true, force: true }))
  );
  return { branch };
});

// src/createClosingIfAbandoned.ts
var createClosingIfAbandoned = (create2, onError) => Effect_exports.suspend(() => {
  let pending;
  return Effect_exports.tryPromise({
    try: () => pending = create2(),
    catch: onError
  }).pipe(
    Effect_exports.onInterrupt(
      () => Effect_exports.sync(() => {
        pending?.then((handle) => handle.close()).catch(() => void 0);
      })
    )
  );
});
var toMountPath = (p) => process.platform === "win32" ? p.replaceAll("\\", "/") : p;
var relativeWithin = (child, parent) => {
  const rel = relative(parent, child);
  return rel.startsWith("..") || isAbsolute(rel) ? Option_exports.none() : Option_exports.some(rel);
};
var fileAt = (p) => Effect_exports.gen(function* () {
  const real = yield* realPath(p);
  if (Option_exports.isNone(real)) {
    return [];
  }
  const stat5 = yield* statOf(real.value);
  return Option_exports.isSome(stat5) && stat5.value.isFile() ? [real.value] : [];
});
var worktreeConfigIn = (dir) => Effect_exports.gen(function* () {
  yield* ensureFile(join(dir, "config.worktree"));
  return yield* fileAt(join(dir, "config.worktree"));
});
var ownCommondirIn = (commonDir) => Effect_exports.gen(function* () {
  const commondir = join(commonDir, "commondir");
  yield* ensureFile(commondir, "./\n");
  const stat5 = yield* statOf(commondir);
  if (Option_exports.isSome(stat5) && stat5.value.isFile()) {
    const text = yield* readText(commondir);
    if (Option_exports.isSome(text) && (text.value === "." || text.value === ".\n")) {
      yield* replaceFile(commondir, "./\n");
    }
  }
  return yield* fileAt(commondir);
});
var adminDirsOf = (commonDir) => Effect_exports.gen(function* () {
  const worktrees = join(commonDir, "worktrees");
  const names = yield* listDir(worktrees);
  const dirs = [];
  for (const name of Option_exports.getOrElse(names, () => [])) {
    const stat5 = yield* statOf(join(worktrees, name));
    if (Option_exports.isSome(stat5) && stat5.value.isDirectory()) {
      dirs.push(join(worktrees, name));
    }
  }
  return dirs;
});
var commonDirControlPaths = (commonDir) => Effect_exports.gen(function* () {
  yield* ensureDir(join(commonDir, "hooks"));
  yield* ensureDir(join(commonDir, "info"));
  const files = [
    ...yield* ownCommondirIn(commonDir),
    ...yield* worktreeConfigIn(commonDir)
  ];
  for (const adminDir of yield* adminDirsOf(commonDir)) {
    files.push(
      ...yield* worktreeConfigIn(adminDir),
      ...yield* fileAt(join(adminDir, "commondir")),
      ...yield* fileAt(join(adminDir, "gitdir"))
    );
  }
  return [
    ...["config", "hooks", "info"].map((name) => join(commonDir, name)),
    ...files
  ];
});
var controlPathsOf = (dir) => Effect_exports.gen(function* () {
  const reading = yield* readGitLayout(dir);
  switch (reading.kind) {
    case "directory": {
      return yield* commonDirControlPaths(reading.commonDir);
    }
    case "absorbed-submodule": {
      return [
        reading.pointerFile,
        ...yield* commonDirControlPaths(reading.commonDir)
      ];
    }
    case "linked-worktree": {
      return [
        reading.pointerFile,
        join(reading.gitDir, "commondir"),
        ...yield* commonDirControlPaths(reading.commonDir)
      ];
    }
    case "missing": {
      return [];
    }
    case "other":
    case "invalid": {
      const pointer = yield* realPath(join(dir, ".git"));
      return Option_exports.isSome(pointer) ? [pointer.value] : [];
    }
  }
});
var reposOf = (mounts, worktreeOrRepoPath) => Effect_exports.map(submoduleCheckoutsIn(worktreeOrRepoPath), (submodules) => [
  .../* @__PURE__ */ new Set([
    worktreeOrRepoPath,
    ...mounts.filter((m) => posix.basename(toMountPath(m.hostPath)) === ".git").map((m) => dirname(m.hostPath)),
    ...submodules
  ])
]);
var protectAt = (result, hostPath, sandboxPath) => result.some((m) => m.sandboxPath === sandboxPath) ? result.map(
  (m) => m.sandboxPath === sandboxPath ? { ...m, readonly: true } : m
) : [
  ...result,
  { hostPath: toMountPath(hostPath), sandboxPath, readonly: true }
];
var anchorsWithin = (mount, realMountPath, rel) => {
  if (mount.readonly === true) {
    return [];
  }
  const parts = rel.split(sep);
  return parts.slice(1).map((_, i) => {
    const dir = parts.slice(0, i + 1).join(sep);
    return {
      hostPath: toMountPath(join(realMountPath, dir)),
      sandboxPath: posix.join(mount.sandboxPath, toMountPath(dir))
    };
  });
};
var protectGitControlFiles = (mounts, worktreeOrRepoPath) => Effect_exports.gen(function* () {
  const controlPaths = /* @__PURE__ */ new Set();
  for (const repo of yield* reposOf(mounts, worktreeOrRepoPath)) {
    for (const path of yield* controlPathsOf(repo)) {
      controlPaths.add(path);
    }
  }
  const withRealPaths = yield* Effect_exports.all(
    mounts.map(
      (mount) => realPath(mount.hostPath).pipe(Effect_exports.map((real) => ({ mount, real })))
    )
  );
  let result = mounts.map((m) => ({
    hostPath: m.hostPath,
    sandboxPath: m.sandboxPath,
    readonly: m.readonly
  }));
  const anchors = /* @__PURE__ */ new Map();
  for (const controlPath of controlPaths) {
    for (const { mount, real } of withRealPaths) {
      const rel = real.pipe(
        Option_exports.flatMap((path) => relativeWithin(controlPath, path))
      );
      if (Option_exports.isSome(rel) && Option_exports.isSome(real)) {
        for (const anchor of anchorsWithin(mount, real.value, rel.value)) {
          anchors.set(anchor.sandboxPath, anchor);
        }
        const sandboxPath = rel.value === "" ? mount.sandboxPath : posix.join(mount.sandboxPath, toMountPath(rel.value));
        result = protectAt(result, controlPath, sandboxPath);
      }
    }
  }
  const taken = new Set(result.map((m) => m.sandboxPath));
  return [
    ...result.slice(0, mounts.length),
    ...[...anchors.values()].filter((a) => !taken.has(a.sandboxPath)),
    ...result.slice(mounts.length)
  ];
});

// src/gitMountsAtStart.ts
var isWithin3 = (child, parent) => {
  const rel = relative(parent, child);
  return !rel.startsWith("..") && !isAbsolute(rel);
};
var gitDirsOf = (dir) => Effect_exports.map(readGitLayout(dir), (reading) => ({
  commonDir: reading.kind === "missing" || reading.kind === "other" || reading.kind === "invalid" ? Option_exports.none() : Option_exports.some(reading.commonDir),
  ownAdminDir: reading.kind === "linked-worktree" ? Option_exports.some(reading.gitDir) : Option_exports.none()
}));
var worktreeRecordDirsOf = (commonDir) => Effect_exports.gen(function* () {
  const worktrees = join(commonDir, "worktrees");
  const records = [];
  for (const name of Option_exports.getOrElse(yield* listDir(worktrees), () => [])) {
    const real = yield* realPath(join(worktrees, name));
    const stat5 = Option_exports.isSome(real) ? yield* statOf(real.value) : Option_exports.none();
    if (Option_exports.isSome(real) && Option_exports.isSome(stat5) && stat5.value.isDirectory()) {
      records.push(real.value);
    }
  }
  return records;
});
var otherAdminDirsOf = (dir) => Effect_exports.gen(function* () {
  const { commonDir, ownAdminDir } = yield* gitDirsOf(dir);
  if (Option_exports.isNone(commonDir)) {
    return [];
  }
  const others = [];
  for (const real of yield* worktreeRecordDirsOf(commonDir.value)) {
    if (!Option_exports.contains(ownAdminDir, real)) {
      others.push(real);
    }
  }
  const here = yield* realPath(dir);
  for (const gitDir of yield* modulesUnder(commonDir.value)) {
    for (const record of yield* worktreeRecordsOf(gitDir)) {
      const inside = Option_exports.isSome(record.checkout) && Option_exports.isSome(here) && isWithin3(record.checkout.value, here.value);
      if (!inside) {
        others.push(record.adminDir);
      }
    }
  }
  return others;
});
var markOtherWorktreesOptional = (mounts, worktreeOrRepoPath) => Effect_exports.gen(function* () {
  const others = yield* otherAdminDirsOf(worktreeOrRepoPath);
  return mounts.map(
    (m) => others.some((dir) => isWithin3(m.hostPath, dir)) ? { ...m, optional: true } : m
  );
});
var withoutVanishedMounts = (mounts) => Effect_exports.gen(function* () {
  const kept = [];
  for (const mount of mounts) {
    if (mount.optional !== true || Option_exports.isSome(yield* statOf(mount.hostPath))) {
      kept.push(mount);
    }
  }
  return kept;
});
var gitMountsAtStart = (mounts, worktreeOrRepoPath) => protectGitControlFiles(mounts, worktreeOrRepoPath).pipe(
  Effect_exports.flatMap(
    (protectedMounts) => markOtherWorktreesOptional(protectedMounts, worktreeOrRepoPath)
  ),
  Effect_exports.flatMap(withoutVanishedMounts)
);
var toMountPath2 = (p) => process.platform === "win32" ? p.replaceAll("\\", "/") : p;
var ownSubmoduleInSandbox = (checkout, realWorkspace, sandboxRepoDir) => {
  if (Option_exports.isNone(checkout) || Option_exports.isNone(realWorkspace)) {
    return void 0;
  }
  if (!isWithin2(checkout.value, realWorkspace.value)) {
    return void 0;
  }
  const rel = toMountPath2(relative(realWorkspace.value, checkout.value));
  if (rel === "" || rel === ".sandcastle" || rel.startsWith(".sandcastle/")) {
    return void 0;
  }
  return posix.join(sandboxRepoDir, rel);
};
var rewritesForSubmoduleRecord = (params) => {
  const { relAdmin, mountSandboxPath, ownIn, otherWorktreesSandboxDir } = params;
  const gitdirFile = posix.join("submodule-gitdir", relAdmin, "gitdir");
  if (ownIn !== void 0) {
    const gitdir2 = {
      file: gitdirFile,
      contents: `${posix.join(ownIn, ".git")}
`
    };
    return { gitdir: gitdir2, all: [gitdir2] };
  }
  const standInRel = posix.join(".submodules", relAdmin);
  const gitdir = {
    file: gitdirFile,
    contents: `${posix.join(otherWorktreesSandboxDir, standInRel, ".git")}
`
  };
  const standIn = {
    file: posix.join("worktrees", standInRel, ".git"),
    contents: `gitdir: ${posix.dirname(mountSandboxPath)}
`
  };
  return { gitdir, all: [gitdir, standIn] };
};
var rewriteForRecord = (record, ctx) => Effect_exports.gen(function* () {
  const gitdirPath = yield* realPath(join(record.adminDir, "gitdir"));
  if (Option_exports.isNone(gitdirPath)) {
    return void 0;
  }
  const gitdirFile = toMountPath2(gitdirPath.value);
  const mount = ctx.mounts.find(
    (m) => m.readonly === true && m.hostPath === gitdirFile
  );
  if (mount === void 0) {
    return void 0;
  }
  const relAdmin = toMountPath2(relative(ctx.commonDir, record.adminDir));
  if (relAdmin === "" || relAdmin.startsWith("..") || isAbsolute(relAdmin)) {
    return void 0;
  }
  const ownIn = ownSubmoduleInSandbox(
    record.checkout,
    ctx.realWorkspace,
    ctx.workspace.sandboxRepoDir
  );
  return {
    gitdirFile,
    ...rewritesForSubmoduleRecord({
      relAdmin,
      mountSandboxPath: mount.sandboxPath,
      ownIn,
      otherWorktreesSandboxDir: ctx.otherWorktreesSandboxDir
    })
  };
});
var submoduleRewritesOf = (params) => Effect_exports.gen(function* () {
  const { commonDir, mounts, workspace, otherWorktreesSandboxDir } = params;
  const shownInstead = /* @__PURE__ */ new Map();
  const rewrites = [];
  if (process.platform === "win32") {
    return { shownInstead, rewrites };
  }
  const realWorkspace = yield* realPath(workspace.worktreeOrRepoPath);
  const ctx = {
    commonDir,
    mounts,
    workspace,
    realWorkspace,
    otherWorktreesSandboxDir
  };
  for (const gitDir of yield* modulesUnder(commonDir)) {
    for (const record of yield* worktreeRecordsOf(gitDir)) {
      const result = yield* rewriteForRecord(record, ctx);
      if (result !== void 0) {
        shownInstead.set(result.gitdirFile, result.gitdir);
        rewrites.push(...result.all);
      }
    }
  }
  return { shownInstead, rewrites };
});

// src/worktreeRecordsInSandbox.ts
var OTHER_WORKTREES_SANDBOX_DIR = "/.sandcastle-other-worktrees";
var toMountPath3 = (p) => process.platform === "win32" ? p.replaceAll("\\", "/") : p;
var rewritesFor = (record, gitdirSandboxPath, ownIn) => {
  const name = basename(record);
  if (ownIn !== void 0) {
    const gitdir2 = {
      file: "gitdir",
      contents: `${posix.join(ownIn, ".git")}
`
    };
    return { gitdir: gitdir2, all: [gitdir2] };
  }
  const gitdir = {
    file: posix.join("gitdir-of", name),
    contents: `${posix.join(OTHER_WORKTREES_SANDBOX_DIR, name, ".git")}
`
  };
  const standIn = {
    file: posix.join("worktrees", name, ".git"),
    contents: `gitdir: ${posix.dirname(gitdirSandboxPath)}
`
  };
  return { gitdir, all: [gitdir, standIn] };
};
var writeError = (e) => new WorktreeError({
  message: `Failed to write the sandbox's copies of the worktree records: ${e instanceof Error ? e.message : String(e)}`
});
var writeRewrites = (rewrites) => Effect_exports.gen(function* () {
  const dir = yield* Effect_exports.tryPromise({
    try: () => mkdtemp(join(tmpdir(), "sandcastle-records-")),
    catch: writeError
  });
  const files = rewrites.map((r) => ({
    path: join(dir, ...r.file.split("/")),
    contents: r.contents
  }));
  yield* Effect_exports.tryPromise({
    try: () => Promise.all(
      files.map((f) => mkdir(dirname(f.path), { recursive: true }))
    ),
    catch: writeError
  }).pipe(
    Effect_exports.andThen(
      Effect_exports.tryPromise({
        try: () => Promise.all(files.map((f) => writeFile(f.path, f.contents))),
        catch: writeError
      })
    ),
    Effect_exports.tapError(
      () => Effect_exports.promise(() => rm(dir, { recursive: true, force: true }))
    )
  );
  return dir;
});
var rewritesOf = (mounts, workspace) => Effect_exports.gen(function* () {
  const { commonDir, ownAdminDir } = yield* gitDirsOf(
    workspace.worktreeOrRepoPath
  );
  const records = Option_exports.isSome(commonDir) ? yield* worktreeRecordDirsOf(commonDir.value) : [];
  const shownInstead = /* @__PURE__ */ new Map();
  const rewrites = [];
  for (const record of records) {
    const gitdirFile = toMountPath3(join(record, "gitdir"));
    const mount = mounts.find(
      (m) => m.readonly === true && m.hostPath === gitdirFile
    );
    if (mount !== void 0) {
      const { gitdir, all } = rewritesFor(
        record,
        mount.sandboxPath,
        Option_exports.contains(ownAdminDir, record) ? workspace.sandboxRepoDir : void 0
      );
      shownInstead.set(gitdirFile, gitdir);
      rewrites.push(...all);
    }
  }
  if (Option_exports.isSome(commonDir)) {
    const sub = yield* submoduleRewritesOf({
      commonDir: commonDir.value,
      mounts,
      workspace,
      otherWorktreesSandboxDir: OTHER_WORKTREES_SANDBOX_DIR
    });
    for (const [hostPath, rewrite] of sub.shownInstead) {
      shownInstead.set(hostPath, rewrite);
    }
    rewrites.push(...sub.rewrites);
  }
  return { shownInstead, rewrites };
});
var pointRecordsIntoSandbox = (mounts, workspace) => Effect_exports.gen(function* () {
  const { shownInstead, rewrites } = yield* rewritesOf(mounts, workspace);
  if (rewrites.length === 0) {
    return { mounts: [...mounts], tempDir: void 0 };
  }
  const tempDir = yield* writeRewrites(rewrites);
  const inTemp = (file) => toMountPath3(join(tempDir, ...file.split("/")));
  const redirected = mounts.map((m) => {
    const rewrite = m.readonly === true ? shownInstead.get(m.hostPath) : void 0;
    return rewrite === void 0 ? m : { ...m, hostPath: inTemp(rewrite.file) };
  });
  const standIns = rewrites.some((r) => r.file.startsWith("worktrees/")) ? [
    {
      hostPath: inTemp("worktrees"),
      sandboxPath: OTHER_WORKTREES_SANDBOX_DIR,
      readonly: true
    }
  ] : [];
  return { mounts: [...redirected, ...standIns], tempDir };
});
var sandboxGitMountsAtStart = (provider, mounts, workspace) => gitMountsAtStart(mounts, workspace.worktreeOrRepoPath).pipe(
  Effect_exports.flatMap(
    (atStart) => isNativeSandboxProvider(provider) ? Effect_exports.succeed({ mounts: atStart, tempDir: void 0 }) : pointRecordsIntoSandbox(atStart, workspace)
  )
);
var thenAlways = (promise, run) => promise.catch(() => void 0).then(run).then(() => promise);
var removingOnClose = (created, tempDir) => {
  if (tempDir === void 0) {
    return created;
  }
  const remove2 = () => rm(tempDir, { recursive: true, force: true }).catch(() => void 0);
  const wrapped = created.then((handle) => {
    const close = handle.close.bind(handle);
    handle.close = () => thenAlways(close(), remove2);
    return handle;
  });
  return wrapped.catch(remove2).then(() => wrapped);
};

// src/startSandbox.ts
var CONTAINER_START_TIMEOUT_MS = 12e4;
var SYNC_IN_TIMEOUT_MS = 12e4;
var COPY_PATHS_TIMEOUT_MS = 12e4;
var toResult = (handle) => ({
  handle,
  sandbox: makeSandboxFromHandle(handle),
  worktreePath: handle.worktreePath
});
var isBindMountOptions = (options) => options.provider.tag === "bind-mount";
var isNoSandboxOptions = (options) => options.provider.tag === "none";
var startSandbox = (options) => {
  if (isBindMountOptions(options)) {
    return startBindMountSandbox(options);
  }
  if (isNoSandboxOptions(options)) {
    return startNoSandbox(options);
  }
  return startIsolatedSandbox(options);
};
var startNoSandbox = (options) => Effect_exports.tryPromise({
  try: () => options.provider.create({
    worktreePath: options.worktreeOrRepoPath,
    env: options.env
  }),
  catch: (e) => new WorktreeError({
    message: `Provider '${options.provider.name}' create failed: ${e instanceof Error ? e.message : String(e)}`
  })
}).pipe(Effect_exports.map((handle) => toResult(handle)));
var createBindMount = (options, mounts) => options.provider.create({
  worktreePath: process.platform === "win32" ? options.worktreeOrRepoPath.replaceAll("\\", "/") : options.worktreeOrRepoPath,
  hostRepoPath: options.hostRepoDir,
  mounts,
  env: options.env
});
var startBindMountSandbox = (options) => {
  const { worktreeOrRepoPath, provider } = options;
  const rawMounts = [
    { hostPath: worktreeOrRepoPath, sandboxPath: options.repoDir },
    ...options.gitMounts
  ];
  return sandboxGitMountsAtStart(
    provider,
    normalizeMounts(rawMounts, {
      worktreeHostPath: worktreeOrRepoPath,
      sandboxRepoDir: SANDBOX_REPO_DIR
    }),
    { worktreeOrRepoPath, sandboxRepoDir: options.repoDir }
  ).pipe(
    Effect_exports.flatMap(
      ({ mounts, tempDir }) => createClosingIfAbandoned(
        () => removingOnClose(createBindMount(options, mounts), tempDir),
        (e) => new WorktreeError({
          message: `Provider '${provider.name}' create failed: ${e instanceof Error ? e.message : String(e)}`
        })
      )
    ),
    Effect_exports.map((handle) => toResult(handle)),
    withTimeout(
      CONTAINER_START_TIMEOUT_MS,
      () => new ContainerStartTimeoutError({
        message: `Sandbox container start timed out after ${CONTAINER_START_TIMEOUT_MS}ms`,
        timeoutMs: CONTAINER_START_TIMEOUT_MS
      })
    )
  );
};
var copyPathsIn = (handle, paths, sourceDir) => Effect_exports.gen(function* () {
  for (const relativePath of paths) {
    const hostPath = join(sourceDir, relativePath);
    const exists = yield* Effect_exports.promise(
      () => access(hostPath).then(
        () => true,
        () => false
      )
    );
    if (!exists) {
      continue;
    }
    const sandboxPath = posix.join(handle.worktreePath, relativePath);
    yield* Effect_exports.tryPromise({
      try: () => handle.copyIn(hostPath, sandboxPath),
      catch: (e) => new WorktreeError({
        message: `Failed to copy ${relativePath} into sandbox: ${e instanceof Error ? e.message : String(e)}`
      })
    });
  }
}).pipe(
  withTimeout(
    COPY_PATHS_TIMEOUT_MS,
    () => new CopyToWorktreeTimeoutError({
      message: `Copying paths to worktree timed out after ${COPY_PATHS_TIMEOUT_MS}ms`,
      timeoutMs: COPY_PATHS_TIMEOUT_MS,
      paths
    })
  )
);
var startIsolatedSandbox = (options) => Effect_exports.gen(function* () {
  const handle = yield* createClosingIfAbandoned(
    () => options.provider.create({ env: options.env }),
    (e) => new WorktreeError({
      message: `Isolated provider '${options.provider.name}' setup failed: ${e instanceof Error ? e.message : String(e)}`
    })
  ).pipe(
    withTimeout(
      CONTAINER_START_TIMEOUT_MS,
      () => new ContainerStartTimeoutError({
        message: `Isolated sandbox container start timed out after ${CONTAINER_START_TIMEOUT_MS}ms`,
        timeoutMs: CONTAINER_START_TIMEOUT_MS
      })
    )
  );
  yield* Effect_exports.gen(function* () {
    yield* syncIn(options.hostRepoDir, handle).pipe(
      withTimeout(
        SYNC_IN_TIMEOUT_MS,
        () => new SyncInTimeoutError({
          message: `Sync-in timed out after ${SYNC_IN_TIMEOUT_MS}ms`,
          timeoutMs: SYNC_IN_TIMEOUT_MS
        })
      )
    );
    if (options.copyPaths && options.copyPaths.length > 0) {
      yield* copyPathsIn(handle, options.copyPaths, options.copySourceDir);
    }
  }).pipe(
    Effect_exports.onError(
      () => Effect_exports.tryPromise(() => handle.close()).pipe(Effect_exports.ignore)
    )
  );
  return toResult(handle);
});
var checkOutSubmodules = (target) => Effect_exports.gen(function* () {
  if (process.platform === "win32") {
    return;
  }
  for (const link of yield* gitlinksOf(target.worktreePath)) {
    yield* checkOut(target, link);
  }
}).pipe(
  withTimeout(
    target.timeoutMs,
    () => new WorktreeTimeoutError({
      message: `Checking the host repo's submodules out into ${target.worktreePath} timed out after ${target.timeoutMs}ms`,
      timeoutMs: target.timeoutMs,
      path: target.worktreePath,
      operation: "create"
    })
  )
);
var checkOutSubmodulesFor = (provider, target) => provider?.tag === "isolated" ? Effect_exports.void : checkOutSubmodules(target);
var checkOut = (target, link) => Effect_exports.gen(function* () {
  const gitDir = yield* submoduleGitDirOf(target.hostRepoDir, link.path);
  const label = `Submodule '${link.path}'`;
  if (Option_exports.isNone(gitDir)) {
    yield* Console_exports.log(
      `${label} is not checked out in the host repo, or its git dir is not kept in the host repo's; the worktree leaves it to the agent`
    );
    return;
  }
  const checkout = {
    ...target,
    ...link,
    gitDir: gitDir.value,
    checkout: join(target.worktreePath, link.path),
    label
  };
  const state = yield* stateOf(checkout);
  if (state === "submodule-worktree") {
    yield* moveToPinned(checkout);
  } else {
    if (state === "other") {
      yield* replaceCheckout(checkout);
    }
    if (!(yield* addWorktree(checkout))) {
      return;
    }
  }
  yield* skipSubmoduleUpdate(checkout.worktreePath, checkout.path);
});
var stateOf = (checkout) => Effect_exports.gen(function* () {
  const reading = yield* readGitLayout(checkout.checkout);
  if (reading.kind === "linked-worktree" && reading.commonDir === checkout.gitDir) {
    return "submodule-worktree";
  }
  if (reading.kind !== "missing") {
    return "other";
  }
  const entries = yield* listDir(checkout.checkout);
  return Option_exports.getOrElse(entries, () => []).length === 0 ? "absent" : "other";
});
var addWorktree = (checkout) => git(
  ["worktree", "add", "--detach", checkout.checkout, checkout.commit],
  join(checkout.hostRepoDir, checkout.path)
).pipe(
  Effect_exports.as(true),
  Effect_exports.catchIf(
    (e) => e.message.includes("invalid reference"),
    () => Console_exports.log(
      `${checkout.label} has no commit ${checkout.commit} in its git dir; the worktree leaves it to the agent`
    ).pipe(Effect_exports.as(false))
  )
);
var moveToPinned = (checkout) => Effect_exports.gen(function* () {
  const at = (yield* git(["rev-parse", "HEAD"], checkout.checkout)).trim();
  if (at === checkout.commit) {
    return;
  }
  const status = yield* git(["status", "--porcelain"], checkout.checkout);
  if (status.trim() !== "") {
    yield* Console_exports.warn(
      `${checkout.label} in the worktree has uncommitted changes, so it stays at ${at.slice(0, 7)}; the worktree pins ${checkout.commit.slice(0, 7)}`
    );
    return;
  }
  yield* git(["checkout", "--detach", checkout.commit], checkout.checkout);
  yield* Console_exports.log(
    `Moved ${checkout.label} in the worktree to the commit the worktree pins`
  );
});
var replaceCheckout = (checkout) => Effect_exports.gen(function* () {
  yield* assertPristine(checkout);
  yield* moveAside(checkout.checkout, dirname(checkout.worktreePath)).pipe(
    Effect_exports.flatMap(deleteMoved)
  );
});
var holdsNothingElse = (checkout) => Effect_exports.gen(function* () {
  const at = yield* git(["rev-parse", "HEAD"], checkout.checkout).pipe(
    Effect_exports.orElseSucceed(() => "")
  );
  const status = yield* git(
    ["status", "--porcelain"],
    checkout.checkout
  ).pipe(Effect_exports.orElseSucceed(() => "unknown"));
  if (at.trim() !== checkout.commit || status.trim() !== "") {
    return false;
  }
  if ((yield* readGitLayout(checkout.checkout)).kind !== "directory") {
    return true;
  }
  const refs = yield* git(
    ["for-each-ref", "--format=%(objectname)"],
    checkout.checkout
  ).pipe(Effect_exports.orElseSucceed(() => "unknown"));
  return refs.trim().split("\n").filter((sha) => sha !== "").every((sha) => sha.trim() === checkout.commit);
});
var assertPristine = (checkout) => Effect_exports.gen(function* () {
  if (!(yield* holdsNothingElse(checkout))) {
    return yield* new WorktreeError({
      message: `${checkout.checkout} is not a submodule worktree Sandcastle made, and it holds more than the commit the worktree pins (${checkout.commit.slice(0, 7)}). Its work would be lost if Sandcastle replaced it. Commit or merge it elsewhere, or remove the directory, then run again.`
    });
  }
});
var SandboxFactory = class extends Context_exports.Tag(
  "@ai-hero/sandcastle/SandboxFactory"
)() {
};
var reuseSandboxFactoryLayer = (info, sandbox) => Layer_exports.succeed(SandboxFactory, {
  withSandbox: (makeEffect) => makeEffect(info, sandbox).pipe(
    Effect_exports.map((value) => ({ value, preservedWorktreePath: void 0 }))
  )
});
var SandboxConfig = class extends Context_exports.Tag(
  "@ai-hero/sandcastle/SandboxFactory/SandboxConfig"
)() {
};
var printWorktreePreservedMessage = (worktreePath, reason) => {
  console.error(`
${reason}`);
  console.error(`  To review: cd ${worktreePath}`);
  console.error(`  To clean up: git worktree remove --force ${worktreePath}`);
};
var cleanupTempBranch = (hostRepoDir, tempBranch) => deleteTempBranchIfUnused(hostRepoDir, tempBranch).pipe(
  Effect_exports.tap(({ unmergedCommits }) => {
    if (unmergedCommits === 0) {
      return Effect_exports.void;
    }
    const s = unmergedCommits === 1 ? "" : "s";
    return Effect_exports.all([
      Console_exports.error(
        `
Temporary branch '${tempBranch}' kept: it has ${unmergedCommits} commit${s} not on any other branch.`
      ),
      Console_exports.error(`  To merge: git merge ${tempBranch}`),
      Console_exports.error(`  To discard: git branch -D ${tempBranch}`)
    ]);
  }),
  Effect_exports.asVoid,
  Effect_exports.catchAll(() => Effect_exports.void)
);
var removeWorktree2 = (worktreePath, exit, temp) => remove(worktreePath).pipe(
  Effect_exports.andThen(
    Exit_exports.isSuccess(exit) ? Effect_exports.void : Console_exports.error(`
Worktree removed (no uncommitted changes)`)
  ),
  Effect_exports.andThen(
    temp ? cleanupTempBranch(temp.hostRepoDir, temp.branch) : Effect_exports.void
  ),
  Effect_exports.as(void 0),
  Effect_exports.catchAll(
    (e) => Effect_exports.sync(() => {
      printWorktreePreservedMessage(
        worktreePath,
        `Could not remove the worktree (${e.message}); preserved at ${worktreePath}`
      );
      return worktreePath;
    })
  )
);
var cleanupWorktree = (worktreePath, exit, options) => {
  const { signal, temp } = options;
  if (!Exit_exports.isSuccess(exit) && signal?.aborted === true) {
    printWorktreePreservedMessage(
      worktreePath,
      `Worktree preserved at ${worktreePath}`
    );
    return Effect_exports.succeed(worktreePath);
  }
  return checkWorktreeChanges(worktreePath).pipe(
    Effect_exports.flatMap((changes) => {
      if (changes === "unknown") {
        return Effect_exports.succeed(worktreePath);
      }
      if (changes === "dirty") {
        printWorktreePreservedMessage(
          worktreePath,
          Exit_exports.isSuccess(exit) ? `Run succeeded but worktree has uncommitted changes at ${worktreePath}` : `Worktree preserved at ${worktreePath}`
        );
        return Effect_exports.succeed(worktreePath);
      }
      return removeWorktree2(worktreePath, exit, temp);
    })
  );
};
var sessionFieldsOf = (e) => ({
  ...e.sessionId === void 0 ? {} : { sessionId: e.sessionId },
  ...e.sessionFilePath === void 0 ? {} : { sessionFilePath: e.sessionFilePath }
});
var attachPreservedPath = (path, e) => {
  if (path !== void 0) {
    if (e instanceof AgentIdleTimeoutError) {
      return new AgentIdleTimeoutError({
        message: e.message,
        timeoutMs: e.timeoutMs,
        preservedWorktreePath: path,
        ...sessionFieldsOf(e)
      });
    }
    if (e instanceof AgentError) {
      return new AgentError({
        message: e.message,
        preservedWorktreePath: path,
        ...e.commits === void 0 ? {} : { commits: e.commits },
        ...sessionFieldsOf(e)
      });
    }
  }
  return e;
};
var resolveGitMounts = (gitPath) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const stat5 = yield* fs.stat(gitPath);
  const pointer = { hostPath: gitPath, sandboxPath: gitPath };
  if (stat5.type === "Directory") {
    return [pointer];
  }
  const reading = yield* readGitLayout(dirname(gitPath));
  const commonDir = "commonDirAsWritten" in reading ? reading.commonDirAsWritten : void 0;
  return commonDir === void 0 ? [pointer] : [pointer, { hostPath: commonDir, sandboxPath: commonDir }];
});
var resolveNewWorktreeGitMounts = (hostRepoDir) => {
  const gitPath = join(hostRepoDir, ".git");
  return resolveGitMounts(gitPath).pipe(
    Effect_exports.map((mounts) => {
      const gitDirs = mounts.filter((m) => m.hostPath !== gitPath);
      return gitDirs.length > 0 ? gitDirs : mounts;
    })
  );
};
var WorktreeDockerSandboxFactory = {
  layer: Layer_exports.effect(
    SandboxFactory,
    Effect_exports.gen(function* () {
      const {
        env,
        hostRepoDir,
        copyToWorktree: copyPaths,
        name,
        tempBranch,
        sandboxProvider,
        branchStrategy,
        hooks,
        signal,
        timeouts
      } = yield* SandboxConfig;
      const onWorktreeReady = hooks?.host?.onWorktreeReady ?? [];
      const isHeadMode = branchStrategy.type === "head";
      const branch = branchStrategy.type === "branch" ? branchStrategy.branch : void 0;
      const baseBranch = branchStrategy.type === "branch" ? branchStrategy.baseBranch : void 0;
      const fileSystem = yield* FileSystem_exports.FileSystem;
      const display = yield* Display;
      const tempBranchOf = (worktreeInfo) => branch === void 0 ? { hostRepoDir, branch: worktreeInfo.branch } : void 0;
      const timeoutMs = timeouts?.worktreeCreationMs;
      const pruneAndCreate = () => pruneStale(hostRepoDir, { timeoutMs }).pipe(
        Effect_exports.catchAll(
          (e) => Console_exports.error(
            "[sandcastle] Warning: failed to prune stale worktrees:",
            e.message
          )
        ),
        Effect_exports.andThen(
          branch !== void 0 && branch !== "" ? create(hostRepoDir, {
            branch,
            baseBranch,
            timeoutMs
          }) : create(hostRepoDir, {
            name,
            tempBranch,
            timeoutMs
          })
        ),
        // An isolated provider syncs a git bundle, which has no submodules.
        Effect_exports.flatMap(
          (info) => checkOutSubmodulesFor(sandboxProvider, {
            hostRepoDir,
            worktreePath: info.path,
            timeoutMs: timeoutMs ?? DEFAULT_WORKTREE_CREATION_MS
          }).pipe(Effect_exports.as(info))
        ),
        Effect_exports.provideService(FileSystem_exports.FileSystem, fileSystem),
        // A SIGINT/SIGTERM exits the process before the release below runs,
        // so the worktree stays on disk. Say where it is, as createSandbox()
        // does, instead of leaving it behind silently.
        Effect_exports.map((info) => ({
          ...info,
          unregisterShutdown: registerShutdown(() => {
            printWorktreePreservedMessage(
              info.path,
              `Worktree preserved at ${info.path}`
            );
          })
        }))
      );
      const prepareWorktree = (worktreePath) => (copyPaths && copyPaths.length > 0 ? display.spinner(
        "Copying to worktree",
        copyToWorktree(
          copyPaths,
          hostRepoDir,
          worktreePath,
          timeouts?.copyToWorktreeMs
        )
      ) : Effect_exports.void).pipe(
        Effect_exports.andThen(
          onWorktreeReady.length > 0 ? runHostHooks(onWorktreeReady, worktreePath, signal) : Effect_exports.void
        ),
        Effect_exports.andThen(
          resolveNewWorktreeGitMounts(hostRepoDir).pipe(
            Effect_exports.provideService(FileSystem_exports.FileSystem, fileSystem),
            Effect_exports.mapError(
              (e) => new WorktreeError({
                message: `Failed to resolve git mounts: ${String(e)}`
              })
            )
          )
        ),
        Effect_exports.flatMap(
          (gitMounts) => patchGitMountsForWindows(gitMounts, worktreePath, SANDBOX_REPO_DIR)
        )
      );
      const releaseWorktree = (worktreeInfo, exit) => Effect_exports.sync(worktreeInfo.unregisterShutdown).pipe(
        Effect_exports.andThen(
          cleanupWorktree(worktreeInfo.path, exit, {
            signal,
            temp: tempBranchOf(worktreeInfo)
          })
        ),
        // Removed or kept, the worktree is free for another run now.
        Effect_exports.ensuring(release(worktreeInfo.path)),
        Effect_exports.provideService(FileSystem_exports.FileSystem, fileSystem)
      );
      return {
        withSandbox: (makeEffect) => {
          if (sandboxProvider.tag === "none") {
            let preservedPath;
            if (isHeadMode) {
              return (onWorktreeReady.length > 0 ? runHostHooks(onWorktreeReady, hostRepoDir, signal) : Effect_exports.void).pipe(
                Effect_exports.andThen(
                  Effect_exports.acquireUseRelease(
                    startSandbox({
                      provider: sandboxProvider,
                      hostRepoDir,
                      env,
                      worktreeOrRepoPath: hostRepoDir
                    }),
                    ({ sandbox, worktreePath }) => makeEffect(
                      {
                        hostWorktreePath: hostRepoDir,
                        sandboxRepoPath: worktreePath
                      },
                      sandbox
                    ),
                    ({ handle }) => Effect_exports.tryPromise({
                      try: () => handle.close(),
                      catch: () => void 0
                    }).pipe(Effect_exports.orDie)
                  ).pipe(
                    Effect_exports.map((value) => ({
                      value,
                      preservedWorktreePath: void 0
                    }))
                  )
                )
              );
            }
            return Effect_exports.acquireUseRelease(
              pruneAndCreate(),
              (worktreeInfo) => (copyPaths && copyPaths.length > 0 ? display.spinner(
                "Copying to worktree",
                copyToWorktree(
                  copyPaths,
                  hostRepoDir,
                  worktreeInfo.path,
                  timeouts?.copyToWorktreeMs
                )
              ) : Effect_exports.void).pipe(
                Effect_exports.andThen(
                  onWorktreeReady.length > 0 ? runHostHooks(onWorktreeReady, worktreeInfo.path, signal) : Effect_exports.void
                ),
                Effect_exports.andThen(
                  Effect_exports.acquireUseRelease(
                    startSandbox({
                      provider: sandboxProvider,
                      hostRepoDir,
                      env,
                      worktreeOrRepoPath: worktreeInfo.path
                    }),
                    ({ sandbox, worktreePath }) => makeEffect(
                      {
                        hostWorktreePath: worktreeInfo.path,
                        sandboxRepoPath: worktreePath
                      },
                      sandbox
                    ),
                    ({ handle }) => Effect_exports.tryPromise({
                      try: () => handle.close(),
                      catch: () => void 0
                    }).pipe(Effect_exports.orDie)
                  )
                )
              ),
              (worktreeInfo, exit) => releaseWorktree(worktreeInfo, exit).pipe(
                Effect_exports.tap((p) => {
                  preservedPath = p;
                }),
                Effect_exports.asVoid
              )
            ).pipe(
              Effect_exports.map((value) => ({
                value,
                preservedWorktreePath: preservedPath
              })),
              Effect_exports.mapError(
                (e) => attachPreservedPath(preservedPath, e)
              )
            );
          }
          if (sandboxProvider.tag === "isolated") {
            let preservedPath;
            return Effect_exports.acquireUseRelease(
              pruneAndCreate(),
              (worktreeInfo) => (onWorktreeReady.length > 0 ? runHostHooks(onWorktreeReady, worktreeInfo.path, signal) : Effect_exports.void).pipe(
                Effect_exports.andThen(
                  Effect_exports.acquireUseRelease(
                    startIsolatedSandbox({
                      provider: sandboxProvider,
                      hostRepoDir: worktreeInfo.path,
                      env,
                      copyPaths,
                      copySourceDir: hostRepoDir
                    }),
                    ({ sandbox, worktreePath, handle }) => makeEffect(
                      {
                        hostWorktreePath: worktreeInfo.path,
                        sandboxRepoPath: worktreePath,
                        applyToHost: () => syncOut(worktreeInfo.path, handle)
                      },
                      sandbox
                    ),
                    ({ handle }) => Effect_exports.tryPromise({
                      try: () => handle.close(),
                      catch: () => void 0
                    }).pipe(Effect_exports.orDie)
                  )
                )
              ),
              (worktreeInfo, exit) => releaseWorktree(worktreeInfo, exit).pipe(
                Effect_exports.tap((p) => {
                  preservedPath = p;
                }),
                Effect_exports.asVoid
              )
            ).pipe(
              Effect_exports.map((value) => ({
                value,
                preservedWorktreePath: preservedPath
              })),
              Effect_exports.mapError(
                (e) => attachPreservedPath(preservedPath, e)
              )
            );
          }
          if (isHeadMode) {
            const gitPath = join(hostRepoDir, ".git");
            return (onWorktreeReady.length > 0 ? runHostHooks(onWorktreeReady, hostRepoDir, signal) : Effect_exports.void).pipe(
              Effect_exports.andThen(resolveGitMounts(gitPath)),
              Effect_exports.provideService(FileSystem_exports.FileSystem, fileSystem),
              Effect_exports.mapError(
                (e) => new WorktreeError({
                  message: `Failed to resolve git mounts: ${String(e)}`
                })
              ),
              Effect_exports.flatMap(
                (gitMounts) => (
                  // Patch git mounts for Windows worktree compatibility (ADR-0006)
                  patchGitMountsForWindows(
                    gitMounts,
                    hostRepoDir,
                    SANDBOX_REPO_DIR
                  )
                )
              ),
              Effect_exports.flatMap(
                (gitMounts) => Effect_exports.acquireUseRelease(
                  startBindMountSandbox({
                    provider: sandboxProvider,
                    hostRepoDir,
                    env,
                    worktreeOrRepoPath: hostRepoDir,
                    gitMounts,
                    repoDir: SANDBOX_REPO_DIR
                  }),
                  // Use
                  ({ sandbox, worktreePath, handle }) => makeEffect(
                    {
                      hostWorktreePath: hostRepoDir,
                      sandboxRepoPath: worktreePath,
                      bindMountHandle: handle
                    },
                    sandbox
                  ),
                  // Release
                  ({ handle }) => Effect_exports.tryPromise({
                    try: () => handle.close(),
                    catch: () => void 0
                  }).pipe(Effect_exports.orDie)
                ).pipe(
                  Effect_exports.ensuring(removeMountTempDirs(gitMounts)),
                  Effect_exports.map((value) => ({
                    value,
                    preservedWorktreePath: void 0
                  }))
                )
              )
            );
          }
          let preservedWorktreePath;
          return Effect_exports.acquireUseRelease(
            // Acquire: prune stale worktrees (best-effort), then create the worktree.
            pruneAndCreate(),
            // Use: copy files, run host hooks, resolve+patch git mounts, then start
            // the sandbox under a nested acquireUseRelease.
            (worktreeInfo) => prepareWorktree(worktreeInfo.path).pipe(
              Effect_exports.flatMap(
                (gitMounts) => Effect_exports.acquireUseRelease(
                  // sandboxProvider is guaranteed bind-mount here
                  // (isolated providers return early above)
                  startBindMountSandbox({
                    provider: sandboxProvider,
                    hostRepoDir,
                    env,
                    worktreeOrRepoPath: worktreeInfo.path,
                    gitMounts,
                    repoDir: SANDBOX_REPO_DIR
                  }),
                  ({ sandbox, worktreePath, handle }) => makeEffect(
                    {
                      hostWorktreePath: worktreeInfo.path,
                      sandboxRepoPath: worktreePath,
                      bindMountHandle: handle
                    },
                    sandbox
                  ),
                  ({ handle }) => Effect_exports.tryPromise({
                    try: () => handle.close(),
                    catch: () => void 0
                  }).pipe(Effect_exports.orDie)
                ).pipe(Effect_exports.ensuring(removeMountTempDirs(gitMounts)))
              )
            ),
            // Release: remove or preserve the worktree based on dirty state.
            (worktreeInfo, exit) => releaseWorktree(worktreeInfo, exit).pipe(
              Effect_exports.tap((p) => {
                preservedWorktreePath = p;
              }),
              Effect_exports.asVoid
            )
          ).pipe(
            Effect_exports.map((value) => ({
              value,
              preservedWorktreePath
            })),
            Effect_exports.mapError(
              (e) => attachPreservedPath(preservedWorktreePath, e)
            )
          );
        }
      };
    })
  )
};

export { ClackDisplay, DEFAULT_WORKTREE_CREATION_MS, Display, FileDisplay, SandboxConfig, SandboxFactory, SilentDisplay, WorktreeDockerSandboxFactory, checkOutSubmodulesFor, checkWorktreeChanges, copyToWorktree, create, deleteTempBranchIfUnused, execOk, formatErrorMessage, generateTempBranchName, getCurrentBranch, hostGit, pruneStale, release, remove, resolveGitMounts, resolveNewWorktreeGitMounts, reuseSandboxFactoryLayer, runHostHooks, startBindMountSandbox, startIsolatedSandbox, startSandbox, syncOut, withCommits, withFriendlyErrors, withSandboxLifecycle };
//# sourceMappingURL=chunk-UTSCQRNO.js.map
//# sourceMappingURL=chunk-UTSCQRNO.js.map