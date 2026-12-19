import { createRequire } from 'node:module';
import { ForkNotSupportedError } from './chunk-GU7NJ46V.js';
import { assertNoOwnedConfigKeys } from './chunk-3ZXPZKGQ.js';
import { createHash } from 'crypto';
import { readdir, mkdir, writeFile, readFile, access, rm } from 'fs/promises';
import { homedir, tmpdir } from 'os';
import { join, posix, dirname, relative } from 'path';

createRequire(import.meta.url);
var homeDir = () => homedir();
var firstExistingPath = async (paths) => {
  const [head, ...rest] = paths;
  if (head === void 0) {
    return void 0;
  }
  return await pathExists(head) ? head : firstExistingPath(rest);
};
var pathExists = async (path) => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};
var MAX_PROJECT_DIR_LENGTH = 200;
var claudePathHash = (value) => {
  const hash = value.split("").reduce((acc, unit) => Math.imul(31, acc) + (unit.codePointAt(0) ?? 0), 0);
  return Math.abs(Math.imul(hash, 1)).toString(36);
};
var encodeProjectPath = (cwd) => {
  const isRoot = cwd === "/" || /^[A-Za-z]:[\\/]?$/u.test(cwd);
  const normalized = isRoot ? cwd : cwd.replace(/[\\/]+$/u, "");
  const encoded = normalized.replaceAll(/[^A-Za-z0-9]/gu, "-");
  if (encoded.length <= MAX_PROJECT_DIR_LENGTH) {
    return encoded;
  }
  return `${encoded.slice(0, MAX_PROJECT_DIR_LENGTH)}-${claudePathHash(normalized)}`;
};
var DEFAULT_SANDBOX_DIRS = { home: "/home/agent", tmp: "/tmp" };
var sandboxDirsOf = (handle) => ({
  home: handle.sandboxHomedir ?? DEFAULT_SANDBOX_DIRS.home,
  tmp: handle.sandboxTmpdir ?? DEFAULT_SANDBOX_DIRS.tmp
});
var claudeHostSessionPath = (cwd, id, projectsDir) => {
  const base = projectsDir ?? join(homeDir(), ".claude", "projects");
  return join(base, encodeProjectPath(cwd), `${id}.jsonl`);
};
var claudeSandboxSessionPath = (cwd, id, projectsDir) => posix.join(projectsDir, encodeProjectPath(cwd), `${id}.jsonl`);
var claudeSubagentsDirInSandbox = (cwd, id, projectsDir) => posix.join(projectsDir, encodeProjectPath(cwd), id, "subagents");
var claudeSubagentsDirOnHost = (cwd, id, projectsDir) => {
  const base = projectsDir ?? join(homeDir(), ".claude", "projects");
  return join(base, encodeProjectPath(cwd), id, "subagents");
};
var listClaudeSubagentSessionsInSandbox = async (cwd, id, handle, sandboxProjectsDir) => {
  const dir = claudeSubagentsDirInSandbox(cwd, id, sandboxProjectsDir);
  const result = await handle.exec(
    `find ${JSON.stringify(dir)} -type f -name ${JSON.stringify("agent-*.jsonl")} 2>/dev/null`
  );
  if (result.exitCode !== 0) {
    return [];
  }
  const stdout = result.stdout.trim();
  if (stdout === "") {
    return [];
  }
  return stdout.split("\n").filter((line) => line !== "");
};
var findClaudeSessionOnHost = async (id, projectsDir) => {
  const root = projectsDir ?? join(homeDir(), ".claude", "projects");
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return { path: void 0, searchedRoot: root };
  }
  const candidates = entries.filter((entry) => entry.isDirectory()).map((entry) => join(root, entry.name, `${id}.jsonl`));
  return { path: await firstExistingPath(candidates), searchedRoot: root };
};
var rewriteEntryCwd = (entry, fromCwd, toCwd) => {
  if (typeof entry.cwd === "string" && entry.cwd === fromCwd) {
    entry.cwd = toCwd;
  }
  if (entry.type === "session_meta" && isRecord(entry.payload) && typeof entry.payload.cwd === "string" && entry.payload.cwd === fromCwd) {
    entry.payload.cwd = toCwd;
  }
};
var rewriteSessionCwd = (content, fromCwd, toCwd) => {
  if (content === "") {
    return "";
  }
  return content.split("\n").map((line) => {
    if (line === "") {
      return line;
    }
    try {
      const entry = JSON.parse(line);
      if (!isRecord(entry)) {
        return line;
      }
      rewriteEntryCwd(entry, fromCwd, toCwd);
      return JSON.stringify(entry);
    } catch {
      return line;
    }
  }).join("\n");
};
var transferClaudeSession = (jsonl, fromCwd, toCwd) => rewriteSessionCwd(jsonl, fromCwd, toCwd);
var isCodexSessionFilename = (filename, id) => filename.startsWith("rollout-") && filename.endsWith(`-${id}.jsonl`);
var findCodexSessionOnHost = async (id, sessionsDir) => {
  const root = sessionsDir ?? join(homeDir(), ".codex", "sessions");
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return { path: void 0, searchedRoot: root };
  }
  for (const entry of entries) {
    const child = join(root, entry.name);
    if (entry.isFile() && isCodexSessionFilename(entry.name, id)) {
      return { path: child, searchedRoot: root };
    }
    if (entry.isDirectory()) {
      const { path } = await findCodexSessionOnHost(id, child);
      if (path !== void 0) {
        return { path, searchedRoot: root };
      }
    }
  }
  return { path: void 0, searchedRoot: root };
};
var requireHostSessionPath = (found, id) => {
  if (found.path === void 0) {
    throw new Error(`session ${id} not found in ${found.searchedRoot}`);
  }
  return found.path;
};
var locateSandboxSessionFile = async (handle, sessionsDir, nameGlob) => {
  const result = await handle.exec(
    `find ${JSON.stringify(sessionsDir)} -type f -name ${JSON.stringify(nameGlob)} -print -quit`
  );
  const [path = ""] = result.stdout.trim().split("\n");
  if (result.exitCode !== 0 || path === "") {
    throw new Error(`session ${nameGlob} not found in ${sessionsDir}`);
  }
  return { path, relativePath: posix.relative(sessionsDir, path) };
};
var transferCodexSession = (jsonl, fromCwd, toCwd) => rewriteSessionCwd(jsonl, fromCwd, toCwd);
var encodePiSessionDir = (cwd) => {
  const stripped = cwd.replace(/^[/\\]/u, "");
  const replaced = stripped.replaceAll(/[/\\:]/gu, "-");
  return `--${replaced}--`;
};
var piSessionDirPath = (cwd, sessionsDir) => {
  const base = sessionsDir ?? join(homeDir(), ".pi", "agent", "sessions");
  return join(base, encodePiSessionDir(cwd));
};
var isPiSessionFilename = (filename, id) => filename.endsWith(`_${id}.jsonl`);
var findPiSessionOnHost = async (id, sessionsDir) => {
  const root = sessionsDir ?? join(homeDir(), ".pi", "agent", "sessions");
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return { path: void 0, searchedRoot: root };
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const dirAbs = join(root, entry.name);
    let files;
    try {
      files = await readdir(dirAbs);
    } catch {
      continue;
    }
    const match = files.find((name) => isPiSessionFilename(name, id));
    if (match !== void 0) {
      return { path: join(dirAbs, match), searchedRoot: root };
    }
  }
  return { path: void 0, searchedRoot: root };
};
var transferPiSession = (jsonl, fromCwd, toCwd) => {
  if (jsonl === "") {
    return "";
  }
  return jsonl.split("\n").map((line) => {
    if (line === "") {
      return line;
    }
    try {
      const entry = JSON.parse(line);
      if (isRecord(entry) && entry.type === "session" && typeof entry.cwd === "string" && entry.cwd === fromCwd) {
        entry.cwd = toCwd;
        return JSON.stringify(entry);
      }
      return line;
    } catch {
      return line;
    }
  }).join("\n");
};
var isRecord = (value) => typeof value === "object" && value !== null;
var copilotSessionPath = (sessionsDir, id) => posix.join(sessionsDir, id, "events.jsonl");
var copilotHostSessionsDir = () => join(homeDir(), ".copilot", "session-state");
var rewriteCopilotEvent = (line, fromCwd, toCwd) => {
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return line;
  }
  const data = isRecord(entry) ? entry["data"] : void 0;
  const context = isRecord(data) ? data["context"] : void 0;
  if (!isRecord(context)) {
    return line;
  }
  const keys = ["cwd", "gitRoot"].filter((key) => context[key] === fromCwd);
  for (const key of keys) {
    context[key] = toCwd;
  }
  return keys.length > 0 ? JSON.stringify(entry) : line;
};
var transferCopilotSession = (jsonl, fromCwd, toCwd) => jsonl.split("\n").map(
  (line) => line === "" ? line : rewriteCopilotEvent(line, fromCwd, toCwd)
).join("\n");
var cursorChatDirName = (cwd) => createHash("md5").update(cwd).digest("hex");
var cursorHostChatsDir = () => join(homeDir(), ".cursor", "chats");
var opencodeHostSessionsDir = () => join(homeDir(), ".local", "share", "opencode", "sandcastle-sessions");
var vibeHostSessionsDir = () => join(homeDir(), ".vibe", "sandcastle-sessions");
var vibeHostSessionDir = (id) => join(homeDir(), ".vibe", "logs", "session", "unified", id);
var opencodeHostDatabase = () => join(homeDir(), ".local", "share", "opencode", "opencode.db");
var sandboxCommandError = (command, result) => new Error(
  `\`${command}\` exited with code ${result.exitCode}: ${result.stderr.trim()}`
);
var captureSessionFile = (layout) => async (transfer) => {
  const { hostCwd, sandboxCwd, sessionId, handle } = transfer;
  const source = layout.sandboxPath(
    sandboxCwd,
    sessionId,
    sandboxDirsOf(handle)
  );
  if (layout.sandboxInterchange !== void 0) {
    const interchange = await layout.sandboxInterchange(handle);
    const command = interchange.export(sessionId, source);
    const result = await handle.exec(command, { cwd: sandboxCwd });
    if (result.exitCode !== 0) {
      throw sandboxCommandError(command, result);
    }
  }
  const target = layout.hostPath(hostCwd, sessionId);
  await mkdir(dirname(target), { recursive: true });
  await handle.copyFileOut(source, target);
  if (layout.rewrite !== void 0) {
    const content = await readFile(target, "utf8");
    await writeFile(target, layout.rewrite(content, sandboxCwd, hostCwd));
  }
};
var resumeSessionFile = (layout) => async (transfer) => {
  const { hostCwd, sandboxCwd, sessionId, handle } = transfer;
  const source = layout.hostPath(hostCwd, sessionId);
  const target = layout.sandboxPath(
    sandboxCwd,
    sessionId,
    sandboxDirsOf(handle)
  );
  const dir = JSON.stringify(posix.dirname(target));
  if (layout.rewrite === void 0) {
    await handle.exec(`mkdir -p ${dir}`);
    await handle.copyFileIn(source, target);
    if (layout.sandboxInterchange !== void 0) {
      const interchange = await layout.sandboxInterchange(handle);
      const command = interchange.import(sessionId, target);
      const result2 = await handle.exec(command, { cwd: sandboxCwd });
      if (result2.exitCode !== 0) {
        throw sandboxCommandError(command, result2);
      }
    }
    return;
  }
  const content = await readFile(source, "utf8");
  const result = await handle.exec(
    `mkdir -p ${dir} && cat > ${JSON.stringify(target)}`,
    { stdin: layout.rewrite(content, hostCwd, sandboxCwd) }
  );
  if (result.exitCode !== 0) {
    throw new Error(`writing ${target} failed: ${result.stderr}`);
  }
};
var makeSessionFileStorage = (layout) => ({
  hostSessionFilePath: (cwd, id) => layout.hostPath(cwd, id),
  existsOnHost: async (cwd, id) => pathExists(layout.hostPath(cwd, id)),
  readHostSession: async (cwd, id) => {
    const path = layout.hostPath(cwd, id);
    return await pathExists(path) ? readFile(path, "utf8") : void 0;
  },
  findByIdOnHost: async (id) => {
    let subdirs = [];
    try {
      subdirs = await readdir(layout.hostRoot);
    } catch {
    }
    return {
      path: await firstExistingPath(layout.hostPathsById(id, subdirs)),
      searchedRoot: layout.hostRoot
    };
  },
  captureToHost: captureSessionFile(layout),
  resumeIntoSandbox: resumeSessionFile(layout)
});

// src/codexConfig.ts
var CODEX_OWNED_KEYS = {
  model: "`codex(model)`",
  model_reasoning_effort: "the `effort` option",
  approval_policy: "the `approvalsReviewer` option",
  sandbox_mode: "the `approvalsReviewer` option",
  approvals_reviewer: "the `approvalsReviewer` option"
};
var CODEX_OWNED = Object.entries(
  CODEX_OWNED_KEYS
).map(([key, use]) => ({ path: [key], use }));
var assertNoOwnedCodexKeys = (config) => {
  assertNoOwnedConfigKeys("codex", config, CODEX_OWNED);
};
var BARE_KEY = /^[A-Za-z0-9_-]+$/u;
var isTable = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var entriesOf = (table) => Object.entries(table).filter(([, value]) => value !== void 0);
var tomlString = (s) => JSON.stringify(s).replaceAll("\x7F", String.raw`\u007f`);
var tomlKey = (key) => BARE_KEY.test(key) ? key : tomlString(key);
var tomlNumber = (n) => {
  if (Number.isNaN(n)) return "nan";
  if (n === Infinity) return "inf";
  if (n === -Infinity) return "-inf";
  return String(n);
};
var tomlValue = (value) => {
  if (typeof value === "string") return tomlString(value);
  if (typeof value === "number") return tomlNumber(value);
  if (typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => tomlValue(item)).join(", ")}]`;
  }
  if (isTable(value)) {
    const pairs = entriesOf(value).map(
      ([key, item]) => `${tomlKey(key)} = ${tomlValue(item)}`
    );
    return pairs.length === 0 ? "{}" : `{ ${pairs.join(", ")} }`;
  }
  throw new TypeError(
    `Codex config can't hold a value of type ${typeof value}`
  );
};
var isNonBareKey = (key) => !BARE_KEY.test(key);
var flatten = (table, path) => {
  const entries = entriesOf(table);
  if (path.length > 0 && entries.length === 0) {
    return [`${path.join(".")}=${tomlValue(table)}`];
  }
  const nonBare = entries.filter(([key]) => isNonBareKey(key));
  if (path.length === 0 && nonBare.length > 0) {
    throw new TypeError("Codex config's top-level keys are bare TOML keys");
  }
  const inline = nonBare.length === 0 ? [] : [`${path.join(".")}=${tomlValue(Object.fromEntries(nonBare))}`];
  const bare = entries.filter(([key]) => !isNonBareKey(key)).flatMap(
    ([key, value]) => isTable(value) ? flatten(value, [...path, key]) : [`${[...path, key].join(".")}=${tomlValue(value)}`]
  );
  return [...inline, ...bare];
};
var codexConfigOverrides = (config) => config === void 0 ? [] : flatten(config, []);

// src/claudeCodeConfig.ts
var CLAUDE_CODE_OWNED = [
  { path: ["model"], use: "`claudeCode(model)`" },
  { path: ["effortLevel"], use: "the `effort` option" },
  { path: ["env"], use: "the `env` option" },
  { path: ["permissions", "defaultMode"], use: "the `permissionMode` option" }
];
var assertNoOwnedClaudeCodeKeys = (config) => {
  assertNoOwnedConfigKeys("claudeCode", config, CLAUDE_CODE_OWNED);
};
var claudeCodeConfigArgs = (config) => {
  const json = JSON.stringify(config ?? {});
  return json === "{}" ? [] : ["--settings", json];
};

// src/openCodeConfig.ts
var OPENCODE_OWNED_KEYS = {
  model: "`opencode(model)`",
  default_agent: "the `agent` option"
};
var OPENCODE_OWNED = Object.entries(
  OPENCODE_OWNED_KEYS
).map(([key, use]) => ({ path: [key], use }));
var assertNoOwnedOpenCodeKeys = (config) => {
  assertNoOwnedConfigKeys("opencode", config, OPENCODE_OWNED);
};
var OPENCODE_CONFIG_CONTENT = "OPENCODE_CONFIG_CONTENT";
var assertOneOpenCodeConfig = (config, env) => {
  if (config !== void 0 && env !== void 0 && OPENCODE_CONFIG_CONTENT in env) {
    throw new Error(
      `opencode(): pass OpenCode configuration through either \`config\` or \`env.${OPENCODE_CONFIG_CONTENT}\`, not both. \`config\` is sent as ${OPENCODE_CONFIG_CONTENT}, so one would overwrite the other.`
    );
  }
};
var openCodeConfigEnv = (config) => config === void 0 ? {} : { [OPENCODE_CONFIG_CONTENT]: JSON.stringify(config) };

// src/AgentProvider.ts
var PLAIN_NAME = /^[A-Za-z0-9._-]+$/u;
var isPlainSessionId = (id) => PLAIN_NAME.test(id) && id !== "." && id !== "..";
var sessionIdEvent = (id) => {
  if (typeof id !== "string") return [];
  return id === "" || isPlainSessionId(id) ? [{ type: "session_id", sessionId: id }] : [{ type: "unusable_session_id", sessionId: id }];
};
var CLAUDE_LIMIT_SUBTYPES = {
  error_max_turns: "max-turns",
  error_max_budget_usd: "max-budget"
};
var shellEscape = (s) => `'${s.replaceAll("'", String.raw`'\''`)}'`;
var renderExtraArgs = (extraArgs) => {
  const args = typeof extraArgs === "function" ? extraArgs() : extraArgs;
  return (args ?? []).map((arg) => ` ${shellEscape(arg)}`).join("");
};
var contextWindowEvent = (input, ...cacheBuckets) => {
  if (typeof input !== "number") return [];
  let tokens = input;
  for (const n of cacheBuckets) if (typeof n === "number") tokens += n;
  return tokens > 0 ? [{ type: "context_window", contextWindow: { tokens } }] : [];
};
var parseClaudeContextWindow = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    if (obj.type !== "assistant" || obj.parent_tool_use_id) return [];
    const u = obj.message?.usage;
    return contextWindowEvent(
      u?.input_tokens,
      u?.cache_creation_input_tokens,
      u?.cache_read_input_tokens
    );
  } catch {
    return [];
  }
};
var TOOL_ARG_FIELDS = {
  Bash: "command",
  WebSearch: "query",
  WebFetch: "url",
  Agent: "description",
  Skill: "skill"
};
var messageField = (value) => typeof value === "object" && value !== null && "message" in value && typeof value.message === "string" ? value.message : void 0;
var extractErrorMessage = (obj) => {
  if (typeof obj !== "object" || obj === null) {
    return void 0;
  }
  const err = "error" in obj ? obj.error : void 0;
  if (typeof err === "string") {
    return err;
  }
  if (typeof err === "object" && err !== null) {
    const nested = messageField(err) ?? ("data" in err ? messageField(err.data) : void 0);
    if (nested !== void 0) {
      return nested;
    }
  }
  return messageField(obj);
};
var toolCallFromClaudeBlock = (block) => {
  if (block.type !== "tool_use" || typeof block.name !== "string" || block.input === void 0) {
    return void 0;
  }
  const argField = TOOL_ARG_FIELDS[block.name];
  if (argField === void 0) {
    return void 0;
  }
  const argValue = block.input[argField];
  if (typeof argValue !== "string") {
    return void 0;
  }
  return { type: "tool_call", name: block.name, args: argValue };
};
var mergeAdjacentText = (events) => {
  const merged = [];
  for (const event of events) {
    const last = merged.at(-1);
    if (event.type === "text" && last?.type === "text") {
      merged[merged.length - 1] = {
        type: "text",
        text: last.text + event.text
      };
    } else {
      merged.push(event);
    }
  }
  return merged;
};
var parseClaudeAssistantContent = (content) => mergeAdjacentText(
  content.flatMap((block) => {
    if (block.type === "text" && typeof block.text === "string") {
      return [{ type: "text", text: block.text }];
    }
    const toolCall = toolCallFromClaudeBlock(block);
    return toolCall === void 0 ? [] : [toolCall];
  })
);
var parseClaudeResult = (obj) => {
  if (typeof obj !== "object" || obj === null) return [];
  const subtype = Reflect.get(obj, "subtype");
  const result = Reflect.get(obj, "result");
  const isError = Reflect.get(obj, "is_error") === true;
  const errorList = Reflect.get(obj, "errors");
  const errors = Array.isArray(errorList) ? errorList.filter((e) => typeof e === "string").join("\n") : "";
  const limit = typeof subtype === "string" && Object.hasOwn(CLAUDE_LIMIT_SUBTYPES, subtype) ? CLAUDE_LIMIT_SUBTYPES[subtype] : void 0;
  if (limit !== void 0) {
    return [{ type: "limit_stop", reason: limit, message: errors }];
  }
  if (typeof result === "string") {
    if (isError) {
      return [{ type: "error", message: result }];
    }
    return [{ type: "result", result }];
  }
  if (isError && errors !== "") {
    return [{ type: "failure_detail", message: errors }];
  }
  return [];
};
var parseStreamJsonLine = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    if (obj.type === "assistant" && Array.isArray(obj.message?.content)) {
      return parseClaudeAssistantContent(
        obj.message.content
      );
    }
    if (obj.type === "result") {
      return parseClaudeResult(obj);
    }
    if (obj.type === "system" && obj.subtype === "init" && typeof obj.session_id === "string") {
      return sessionIdEvent(obj.session_id);
    }
  } catch {
  }
  return [];
};
var cursorToolCallArg = (toolCall, field) => {
  if (typeof toolCall !== "object" || toolCall === null) {
    return void 0;
  }
  const args = Reflect.get(toolCall, "args");
  if (typeof args !== "object" || args === null) {
    return void 0;
  }
  const value = Reflect.get(args, field);
  return typeof value === "string" ? value : void 0;
};
var CURSOR_TYPED_TOOL_CALLS = [
  { kind: "readToolCall", name: "Read", field: "path" },
  { kind: "writeToolCall", name: "Write", field: "path" },
  { kind: "editToolCall", name: "Edit", field: "path" },
  { kind: "shellToolCall", name: "Bash", field: "command" }
];
var parseCursorFunctionToolCall = (fn) => {
  if (typeof fn !== "object" || fn === null) {
    return [];
  }
  const name = Reflect.get(fn, "name");
  if (typeof name !== "string") {
    return [];
  }
  const rawArguments = Reflect.get(fn, "arguments");
  const rawArgs = typeof rawArguments === "string" ? rawArguments : "";
  if (rawArgs === "") {
    return [{ type: "tool_call", name, args: "" }];
  }
  try {
    const parsedArgs = JSON.parse(rawArgs);
    const command = typeof parsedArgs === "object" && parsedArgs !== null ? Reflect.get(parsedArgs, "command") : void 0;
    if (typeof command === "string") {
      return [{ type: "tool_call", name: "Bash", args: command }];
    }
  } catch {
  }
  return [{ type: "tool_call", name, args: rawArgs }];
};
var parseCursorToolCallStarted = (obj) => {
  if (obj.type !== "tool_call" || obj.subtype !== "started") {
    return [];
  }
  const toolCall = obj.tool_call;
  if (typeof toolCall !== "object" || toolCall === null) {
    return [];
  }
  for (const { kind, name, field } of CURSOR_TYPED_TOOL_CALLS) {
    const args = cursorToolCallArg(Reflect.get(toolCall, kind), field);
    if (args !== void 0) {
      return [{ type: "tool_call", name, args }];
    }
  }
  return parseCursorFunctionToolCall(Reflect.get(toolCall, "function"));
};
var parseCursorStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    return [];
  }
  if (obj.type === "tool_call") {
    return parseCursorToolCallStarted(obj);
  }
  return parseStreamJsonLine(line);
};
var readSandboxFile = async (handle, sandboxPath, tag) => {
  const tmpPath = join(
    tmpdir(),
    `sandcastle-${tag}-${Date.now()}-${Math.random().toString(36).slice(2)}.jsonl`
  );
  await handle.copyFileOut(sandboxPath, tmpPath);
  try {
    return await readFile(tmpPath, "utf8");
  } finally {
    await rm(tmpPath, { force: true }).catch(() => {
    });
  }
};
var writeSandboxFile = async (handle, { sandboxPath, content, tag }) => {
  const tmpPath = join(
    tmpdir(),
    `sandcastle-${tag}-${Date.now()}-${Math.random().toString(36).slice(2)}.jsonl`
  );
  await writeFile(tmpPath, content);
  try {
    await handle.exec(`mkdir -p ${JSON.stringify(posix.dirname(sandboxPath))}`);
    await handle.copyFileIn(tmpPath, sandboxPath);
  } finally {
    await rm(tmpPath, { force: true }).catch(() => {
    });
  }
};
var copyClaudeSessionFile = async ({
  handle,
  sourcePath,
  fromCwd,
  toCwd,
  destPath,
  tag
}) => {
  const jsonl = await readSandboxFile(handle, sourcePath, tag);
  const rewritten = transferClaudeSession(jsonl, fromCwd, toCwd);
  await mkdir(dirname(destPath), { recursive: true });
  await writeFile(destPath, rewritten);
};
var captureClaudeSubagents = async ({
  handle,
  hostCwd,
  sandboxCwd,
  sessionId,
  sandboxProjectsDir,
  hostProjectsDir
}) => {
  const subagentSandboxPaths = await listClaudeSubagentSessionsInSandbox(
    sandboxCwd,
    sessionId,
    handle,
    sandboxProjectsDir
  );
  const hostSubagentsDir = claudeSubagentsDirOnHost(
    hostCwd,
    sessionId,
    hostProjectsDir
  );
  for (const sandboxSubagentPath of subagentSandboxPaths) {
    try {
      await copyClaudeSessionFile({
        handle,
        sourcePath: sandboxSubagentPath,
        fromCwd: sandboxCwd,
        toCwd: hostCwd,
        destPath: join(hostSubagentsDir, posix.basename(sandboxSubagentPath)),
        tag: "claude-sub"
      });
    } catch (error) {
      console.error(
        `sandcastle: failed to capture Claude subagent transcript ${sandboxSubagentPath}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
};
var resumeClaudeIntoSandbox = async ({ hostCwd, sandboxCwd, sessionId, handle }, dirs) => {
  const hostPath = claudeHostSessionPath(
    hostCwd,
    sessionId,
    dirs.hostProjectsDir
  );
  const jsonl = await readFile(hostPath, "utf8");
  await writeSandboxFile(handle, {
    sandboxPath: claudeSandboxSessionPath(
      sandboxCwd,
      sessionId,
      dirs.sandboxProjectsDir
    ),
    content: transferClaudeSession(jsonl, hostCwd, sandboxCwd),
    tag: "claude-res"
  });
};
var captureClaudeSession = (capture) => (
  // Main session: failure is fatal — the user expects their session.
  copyClaudeSessionFile({
    handle: capture.handle,
    sourcePath: claudeSandboxSessionPath(
      capture.sandboxCwd,
      capture.sessionId,
      capture.sandboxProjectsDir
    ),
    fromCwd: capture.sandboxCwd,
    toCwd: capture.hostCwd,
    destPath: claudeHostSessionPath(
      capture.hostCwd,
      capture.sessionId,
      capture.hostProjectsDir
    ),
    tag: "claude-cap"
  }).then(() => captureClaudeSubagents(capture))
);
var makeClaudeSessionStorage = (options) => {
  const hostProjectsDir = options?.sessionStorage?.hostProjectsDir;
  const sandboxProjectsDirOf = (handle) => options?.sessionStorage?.sandboxProjectsDir ?? posix.join(sandboxDirsOf(handle).home, ".claude", "projects");
  return {
    hostSessionFilePath: (cwd, id) => claudeHostSessionPath(cwd, id, hostProjectsDir),
    existsOnHost: (cwd, id) => pathExists(claudeHostSessionPath(cwd, id, hostProjectsDir)),
    readHostSession: async (cwd, id) => {
      const path = claudeHostSessionPath(cwd, id, hostProjectsDir);
      if (!await pathExists(path)) return void 0;
      return readFile(path, "utf8");
    },
    captureToHost: ({ hostCwd, sandboxCwd, sessionId, handle }) => captureClaudeSession({
      handle,
      hostCwd,
      sandboxCwd,
      sessionId,
      sandboxProjectsDir: sandboxProjectsDirOf(handle),
      hostProjectsDir
    }),
    resumeIntoSandbox: (transfer) => resumeClaudeIntoSandbox(transfer, {
      hostProjectsDir,
      sandboxProjectsDir: sandboxProjectsDirOf(transfer.handle)
    }),
    findByIdOnHost: (id) => findClaudeSessionOnHost(id, hostProjectsDir)
  };
};
var resumeCodexIntoSandbox = async ({ hostCwd, sandboxCwd, sessionId, handle }, dirs) => {
  const found = await findCodexSessionOnHost(sessionId, dirs.hostSessionsDir);
  const path = requireHostSessionPath(found, sessionId);
  const jsonl = await readFile(path, "utf8");
  await writeSandboxFile(handle, {
    sandboxPath: posix.join(
      dirs.sandboxSessionsDir,
      ...relative(found.searchedRoot, path).split(/[\\/]/u)
    ),
    content: transferCodexSession(jsonl, hostCwd, sandboxCwd),
    tag: "codex-res"
  });
};
var makeCodexSessionStorage = (options) => {
  const hostSessionsDir = options?.sessionStorage?.hostSessionsDir;
  const sandboxSessionsDirOf = (handle) => options?.sessionStorage?.sandboxSessionsDir ?? posix.join(sandboxDirsOf(handle).home, ".codex", "sessions");
  const capturedPaths = /* @__PURE__ */ new Map();
  return {
    hostSessionFilePath: (_cwd, id) => capturedPaths.get(id),
    existsOnHost: async (_cwd, id) => {
      const found = await findCodexSessionOnHost(id, hostSessionsDir);
      return found.path !== void 0;
    },
    readHostSession: async (_cwd, id) => {
      const found = await findCodexSessionOnHost(id, hostSessionsDir);
      if (!found.path) return void 0;
      return readFile(found.path, "utf8");
    },
    captureToHost: async ({ hostCwd, sandboxCwd, sessionId, handle }) => {
      const located = await locateSandboxSessionFile(
        handle,
        sandboxSessionsDirOf(handle),
        `rollout-*-${sessionId}.jsonl`
      );
      const jsonl = await readSandboxFile(handle, located.path, "codex-cap");
      const rewritten = transferCodexSession(jsonl, sandboxCwd, hostCwd);
      const root = hostSessionsDir ?? join(homeDir(), ".codex", "sessions");
      const target = join(root, located.relativePath);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, rewritten);
      capturedPaths.set(sessionId, target);
    },
    resumeIntoSandbox: (transfer) => resumeCodexIntoSandbox(transfer, {
      hostSessionsDir,
      sandboxSessionsDir: sandboxSessionsDirOf(transfer.handle)
    }),
    findByIdOnHost: (id) => findCodexSessionOnHost(id, hostSessionsDir)
  };
};
var piHostCaptureTarget = (hostCwd, sandboxPath, hostSessionsDir) => join(piSessionDirPath(hostCwd, hostSessionsDir), posix.basename(sandboxPath));
var resumePiIntoSandbox = async ({ hostCwd, sandboxCwd, sessionId, handle }, dirs) => {
  const found = await findPiSessionOnHost(sessionId, dirs.hostSessionsDir);
  const path = requireHostSessionPath(found, sessionId);
  const jsonl = await readFile(path, "utf8");
  const filename = posix.basename(path.replaceAll("\\", "/"));
  await writeSandboxFile(handle, {
    sandboxPath: posix.join(
      dirs.sandboxSessionsDir,
      encodePiSessionDir(sandboxCwd),
      filename
    ),
    content: transferPiSession(jsonl, hostCwd, sandboxCwd),
    tag: "pi-res"
  });
};
var makePiSessionStorage = (options) => {
  const hostSessionsDir = options?.sessionStorage?.hostSessionsDir;
  const sandboxSessionsDirOf = (handle) => options?.sessionStorage?.sandboxSessionsDir ?? posix.join(sandboxDirsOf(handle).home, ".pi", "agent", "sessions");
  const capturedPaths = /* @__PURE__ */ new Map();
  return {
    hostSessionFilePath: (cwd, id) => capturedPaths.get(id) ?? piSessionDirPath(cwd, hostSessionsDir),
    existsOnHost: async (_cwd, id) => {
      const found = await findPiSessionOnHost(id, hostSessionsDir);
      return found.path !== void 0;
    },
    readHostSession: async (_cwd, id) => {
      const { path } = await findPiSessionOnHost(id, hostSessionsDir);
      return path === void 0 ? void 0 : readFile(path, "utf8");
    },
    captureToHost: async ({ hostCwd, sandboxCwd, sessionId, handle }) => {
      const located = await locateSandboxSessionFile(
        handle,
        sandboxSessionsDirOf(handle),
        `*_${sessionId}.jsonl`
      );
      const jsonl = await readSandboxFile(handle, located.path, "pi-cap");
      const rewritten = transferPiSession(jsonl, sandboxCwd, hostCwd);
      const target = piHostCaptureTarget(
        hostCwd,
        located.path,
        hostSessionsDir
      );
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, rewritten);
      capturedPaths.set(sessionId, target);
    },
    resumeIntoSandbox: (transfer) => resumePiIntoSandbox(transfer, {
      hostSessionsDir,
      sandboxSessionsDir: sandboxSessionsDirOf(transfer.handle)
    }),
    findByIdOnHost: (id) => findPiSessionOnHost(id, hostSessionsDir)
  };
};
var lastAssistantMessage = (messages) => {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role === "assistant") {
      return msg;
    }
  }
  return null;
};
var parsePiAgentEnd = (messages) => {
  const msg = lastAssistantMessage(messages);
  if (msg === null) {
    return [];
  }
  if (msg.stopReason === "error") {
    return [
      {
        type: "error",
        message: typeof msg.errorMessage === "string" && msg.errorMessage ? msg.errorMessage : 'pi stopped with stopReason "error"'
      }
    ];
  }
  const texts = msg.content.flatMap(
    (block) => block.type === "text" && typeof block.text === "string" ? [block.text] : []
  );
  return texts.length > 0 ? [{ type: "result", result: texts.join("") }] : [];
};
var parsePiUsage = (u) => {
  if (typeof u !== "object" || u === null) {
    return void 0;
  }
  const field = (key) => Reflect.get(u, key);
  const input = field("input");
  const output = field("output");
  const cacheRead = field("cacheRead");
  const cacheWrite = field("cacheWrite");
  if (typeof input !== "number" || typeof output !== "number" || typeof cacheRead !== "number" || typeof cacheWrite !== "number") {
    return void 0;
  }
  return {
    inputTokens: input,
    cacheCreationInputTokens: cacheWrite,
    cacheReadInputTokens: cacheRead,
    outputTokens: output
  };
};
var parsePiStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    if (obj.type === "session" && typeof obj.id === "string") {
      return sessionIdEvent(obj.id);
    }
    if (obj.type === "message_end" && obj.message?.role === "assistant") {
      const u = obj.message.usage;
      const usage = parsePiUsage(u);
      return [
        ...contextWindowEvent(u?.input, u?.cacheRead, u?.cacheWrite),
        ...usage ? [{ type: "usage", usage }] : []
      ];
    }
    if (obj.type === "message_update" && obj.assistantMessageEvent) {
      const evt = obj.assistantMessageEvent;
      if (evt.type === "text_delta" && typeof evt.delta === "string") {
        return [{ type: "text", text: evt.delta }];
      }
      return [];
    }
    if (obj.type === "tool_execution_start") {
      const rawName = obj.toolName;
      if (typeof rawName !== "string") return [];
      const toolName = Object.keys(TOOL_ARG_FIELDS).find(
        (name) => name.toLowerCase() === rawName.toLowerCase()
      );
      if (toolName === void 0) return [];
      const argField = TOOL_ARG_FIELDS[toolName];
      if (argField === void 0) return [];
      const args = obj.args;
      if (!args) return [];
      const argValue = args[argField];
      if (typeof argValue !== "string") return [];
      return [{ type: "tool_call", name: toolName, args: argValue }];
    }
    if (obj.type === "agent_error" || obj.type === "error") {
      const msg = extractErrorMessage(obj);
      return msg ? [{ type: "error", message: msg }] : [];
    }
    if (obj.type === "agent_end" && Array.isArray(obj.messages)) {
      return parsePiAgentEnd(obj.messages);
    }
  } catch {
  }
  return [];
};
var pi = (model, options) => ({
  name: "pi",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makePiSessionStorage(options),
  buildPrintCommand({
    prompt,
    resumeSession,
    forkSession
  }) {
    const thinkingFlag = options?.thinking ? ` --thinking ${options.thinking}` : "";
    const sessionFlag = resumeSession ? ` --${forkSession ? "fork" : "session"} ${shellEscape(resumeSession)}` : "";
    return {
      command: `pi -p --mode json --model ${shellEscape(model)}${thinkingFlag}${sessionFlag}${renderExtraArgs(options?.extraArgs)}`,
      stdin: prompt
    };
  },
  buildInteractiveArgs({ prompt }) {
    const args = ["pi", "--model", model];
    if (prompt) args.push(prompt);
    return args;
  },
  parseStreamLine(line) {
    return parsePiStreamLine(line);
  }
});
var parseCodexUsage = (usage) => {
  if (typeof usage !== "object" || usage === null) return void 0;
  const u = usage;
  if (typeof u.input_tokens !== "number" || typeof u.cached_input_tokens !== "number" || typeof u.output_tokens !== "number") {
    return void 0;
  }
  return {
    inputTokens: u.input_tokens - u.cached_input_tokens,
    cacheCreationInputTokens: 0,
    cacheReadInputTokens: u.cached_input_tokens,
    outputTokens: u.output_tokens
  };
};
var parseCodexSessionContextWindow = (content) => {
  const lines = content.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line.startsWith("{")) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type !== "event_msg" || obj.payload?.type !== "token_count") {
        continue;
      }
      const { info } = obj.payload;
      const tokens = info?.last_token_usage?.input_tokens;
      if (typeof tokens !== "number" || tokens <= 0) continue;
      const limit = info.model_context_window;
      return typeof limit === "number" && limit > 0 ? { tokens, limit } : { tokens };
    } catch {
    }
  }
  return void 0;
};
var parseCodexStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    if (obj.type === "thread.started" && typeof obj.thread_id === "string") {
      return sessionIdEvent(obj.thread_id);
    }
    if (obj.type === "item.completed" && obj.item?.type === "agent_message" && typeof obj.item.text === "string") {
      const { text } = obj.item;
      return [
        { type: "text", text },
        { type: "result", result: text }
      ];
    }
    if (obj.type === "item.started" && obj.item?.type === "command_execution" && typeof obj.item.command === "string") {
      return [{ type: "tool_call", name: "Bash", args: obj.item.command }];
    }
    if (obj.type === "error") {
      const msg = extractErrorMessage(obj);
      return msg ? [{ type: "result", result: msg }] : [];
    }
    if (obj.type === "turn.failed") {
      const msg = extractErrorMessage(obj);
      return [{ type: "error", message: msg ?? "codex turn failed" }];
    }
    if (obj.type === "turn.completed") {
      const usage = parseCodexUsage(obj.usage);
      return usage ? [{ type: "usage", usage }] : [];
    }
  } catch {
  }
  return [];
};
var buildCodexPrintCommand = (model, options, { prompt, resumeSession, forkSession }) => {
  const effortFlag = options?.effort ? ` -c ${shellEscape(`model_reasoning_effort="${options.effort}"`)}` : "";
  const approvalsFlags = options?.approvalsReviewer === "auto_review" ? [
    `approval_policy="on-request"`,
    `sandbox_mode="danger-full-access"`,
    `approvals_reviewer="auto_review"`
  ].map((override) => ` -c ${shellEscape(override)}`).join("") : " --dangerously-bypass-approvals-and-sandbox";
  let base;
  if (resumeSession && forkSession) {
    base = `codex exec fork ${shellEscape(resumeSession)}`;
  } else if (resumeSession) {
    base = `codex exec resume ${shellEscape(resumeSession)}`;
  } else {
    base = "codex exec";
  }
  const stdinArg = resumeSession ? " -" : "";
  const configFlags = codexConfigOverrides(options?.config).map((override) => ` -c ${shellEscape(override)}`).join("");
  return {
    command: `${base} --json${approvalsFlags} -m ${shellEscape(model)}${effortFlag}${configFlags}${renderExtraArgs(options?.extraArgs)}${stdinArg}`,
    stdin: prompt
  };
};
var makeCodexProvider = (model, options) => ({
  name: "codex",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makeCodexSessionStorage(options),
  buildPrintCommand(commandOptions) {
    return buildCodexPrintCommand(model, options, commandOptions);
  },
  buildInteractiveArgs({ prompt }) {
    const args = ["codex", "--model", model];
    if (prompt) args.push(prompt);
    return args;
  },
  parseStreamLine(line) {
    return parseCodexStreamLine(line);
  },
  parseSessionContextWindow(content) {
    return parseCodexSessionContextWindow(content);
  }
});
var codex = (model, options) => {
  assertNoOwnedCodexKeys(options?.config);
  return makeCodexProvider(model, options);
};
var makeCursorSessionStorage = (options) => {
  const hostDir = options?.sessionStorage?.hostChatsDir ?? cursorHostChatsDir();
  const sandboxDirOverride = options?.sessionStorage?.sandboxChatsDir;
  return {
    ...makeSessionFileStorage({
      hostRoot: hostDir,
      hostPath: (cwd, id) => join(hostDir, cursorChatDirName(cwd), id, "store.db"),
      hostPathsById: (id, chatDirs) => chatDirs.map((chatDir) => join(hostDir, chatDir, id, "store.db")),
      sandboxPath: (cwd, id, dirs) => posix.join(
        sandboxDirOverride ?? posix.join(dirs.home, ".cursor", "chats"),
        cursorChatDirName(cwd),
        id,
        "store.db"
      )
    }),
    canFork: false
  };
};
var cursor = (model, options) => ({
  name: "cursor",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makeCursorSessionStorage(options),
  buildPrintCommand({
    prompt,
    dangerouslySkipPermissions,
    resumeSession,
    forkSession
  }) {
    if (resumeSession !== void 0 && forkSession === true) {
      throw new ForkNotSupportedError({
        message: "cursor cannot fork a session: its CLI resumes but has no fork. Use resume() to continue the session in place.",
        agentProvider: "cursor"
      });
    }
    const forceFlag = dangerouslySkipPermissions ? " --force" : "";
    const resumeFlag = resumeSession === void 0 ? "" : ` --resume=${shellEscape(resumeSession)}`;
    return {
      command: `agent --print --output-format stream-json --model ${shellEscape(model)}${forceFlag}${resumeFlag}${renderExtraArgs(options?.extraArgs)}`,
      stdin: prompt
    };
  },
  buildInteractiveArgs({
    prompt,
    dangerouslySkipPermissions
  }) {
    const args = ["agent", "--model", model];
    if (dangerouslySkipPermissions) args.push("--force");
    if (prompt) args.push(prompt);
    return args;
  },
  parseStreamLine(line) {
    return parseCursorStreamLine(line);
  }
});
var OPENCODE_TOOL_ARG_FIELDS = {
  bash: "command",
  webfetch: "url",
  task: "description"
};
var parseOpenCodeStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    const { part } = obj;
    if (obj.type === "step_start" && typeof obj.sessionID === "string") {
      return sessionIdEvent(obj.sessionID);
    }
    if (obj.type === "step_finish" && part?.tokens) {
      const t = part.tokens;
      return contextWindowEvent(t.input, t.cache?.read, t.cache?.write);
    }
    if (obj.type === "text" && part?.type === "text" && typeof part.text === "string") {
      return [
        { type: "text", text: part.text },
        { type: "result", result: part.text }
      ];
    }
    if (obj.type === "tool_use" && part?.type === "tool") {
      if (typeof part.tool !== "string") return [];
      const state = part.state;
      if (state?.status !== "completed") return [];
      const { input } = state;
      if (!input) return [];
      const argField = OPENCODE_TOOL_ARG_FIELDS[part.tool];
      const argValue = argField === void 0 ? void 0 : input[argField];
      const args = typeof argValue === "string" ? argValue : JSON.stringify(input);
      return [{ type: "tool_call", name: part.tool, args }];
    }
    if (obj.type === "error") {
      const msg = extractErrorMessage(obj);
      return msg ? [{ type: "error", message: msg }] : [];
    }
  } catch {
  }
  return [];
};
var OPENCODE_V1_INTERCHANGE = {
  export: (id, path) => `opencode export ${shellEscape(id)} > ${shellEscape(path)}`,
  import: (_id, path) => `opencode import ${shellEscape(path)}`
};
var OPENCODE_V2_INTERCHANGE = {
  export: (id, path) => `opencode session export ${shellEscape(id)} --standalone > ${shellEscape(path)}`,
  import: (_id, path) => `opencode session import ${shellEscape(path)} --standalone`
};
var openCodeMajorVersion = (output) => {
  const major = /(?:^|[\sv])(?<major>\d+)\.\d+\.\d+/u.exec(output)?.groups?.["major"];
  return major === void 0 ? void 0 : Number(major);
};
var openCodeMajorVersionIn = (handle) => {
  const found = majorVersions.get(handle);
  if (found !== void 0) {
    return found;
  }
  const major = handle.exec("opencode --version").then(
    (result) => result.exitCode === 0 ? openCodeMajorVersion(result.stdout) : void 0,
    () => void 0
  );
  majorVersions.set(handle, major);
  return major;
};
var majorVersions = /* @__PURE__ */ new WeakMap();
var settledMajors = /* @__PURE__ */ new WeakMap();
var isV2 = (major) => major !== void 0 && major >= 2;
var openCodeInterchange = (handle) => openCodeMajorVersionIn(handle).then(
  (major) => isV2(major) ? OPENCODE_V2_INTERCHANGE : OPENCODE_V1_INTERCHANGE
);
var makeOpenCodeSessionStorage = (options) => {
  const hostDir = options?.sessionStorage?.hostSessionsDir ?? opencodeHostSessionsDir();
  const exportDirOverride = options?.sessionStorage?.sandboxExportDir;
  const hostPath = (id) => join(hostDir, `${id}.json`);
  return makeSessionFileStorage({
    hostRoot: hostDir,
    hostPath: (_cwd, id) => hostPath(id),
    // A no-sandbox run resumes from OpenCode's own database, which can't be
    // queried by id from here; OpenCode reports an unknown id itself.
    hostPathsById: (id) => [hostPath(id), opencodeHostDatabase()],
    sandboxPath: (_cwd, id, dirs) => posix.join(exportDirOverride ?? dirs.tmp, `${id}.json`),
    sandboxInterchange: openCodeInterchange
  });
};
var renderPrintEnv = (env) => Object.entries(env).map(([key, value]) => `export ${key}=${shellEscape(value)}; `).join("");
var buildOpenCodePrintCommand = (model, options, {
  prompt,
  dangerouslySkipPermissions,
  resumeSession,
  forkSession,
  sandbox
}) => {
  const printEnv = renderPrintEnv(openCodeConfigEnv(options?.config));
  const variantFlag = options?.variant ? ` --variant ${shellEscape(options.variant)}` : "";
  const agentFlag = options?.agent ? ` --agent ${shellEscape(options.agent)}` : "";
  const permissionsFlag = dangerouslySkipPermissions ? " --dangerously-skip-permissions" : "";
  const sessionFlags = resumeSession === void 0 ? "" : ` --session ${shellEscape(resumeSession)}${forkSession === true ? " --fork" : ""}`;
  const major = sandbox === void 0 ? void 0 : settledMajors.get(sandbox);
  const standaloneFlag = isV2(major) ? " --standalone" : "";
  return {
    command: `${printEnv}opencode run --format json --model ${shellEscape(model)}${variantFlag}${agentFlag}${permissionsFlag}${sessionFlags}${standaloneFlag}${renderExtraArgs(options?.extraArgs)}`,
    stdin: prompt
  };
};
var opencode = (model, options) => {
  assertOneOpenCodeConfig(options?.config, options?.env);
  assertNoOwnedOpenCodeKeys(options?.config);
  return {
    name: "opencode",
    env: options?.env ?? {},
    captureSessions: options?.captureSessions ?? true,
    sessionStorage: makeOpenCodeSessionStorage(options),
    // Records the reading for `buildPrintCommand`, and settles once it is read.
    prepareSandbox: (handle) => openCodeMajorVersionIn(handle).then((major) => {
      settledMajors.set(handle, major);
      return void 0;
    }),
    buildPrintCommand(commandOptions) {
      return buildOpenCodePrintCommand(model, options, commandOptions);
    },
    buildInteractiveArgs({ prompt }) {
      const args = ["opencode", "--model", model];
      if (options?.agent) args.push("--agent", options.agent);
      if (prompt) args.push("--prompt", prompt);
      return args;
    },
    parseStreamLine(line) {
      return parseOpenCodeStreamLine(line);
    }
  };
};
var parseCopilotStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  try {
    const obj = JSON.parse(line);
    if (obj.type === "assistant.message_delta" && typeof obj.data?.deltaContent === "string") {
      return [{ type: "text", text: obj.data.deltaContent }];
    }
    if (obj.type === "tool.execution_start") {
      const rawName = obj.data?.toolName;
      if (typeof rawName !== "string") return [];
      const toolName = rawName === "bash" ? "Bash" : rawName;
      const argField = TOOL_ARG_FIELDS[toolName];
      if (argField === void 0) return [];
      const args = obj.data?.arguments;
      if (!args) return [];
      const argValue = args[argField];
      if (typeof argValue !== "string") return [];
      return [{ type: "tool_call", name: toolName, args: argValue }];
    }
    if (obj.type === "assistant.message" && typeof obj.data?.content === "string" && obj.data.content.length > 0) {
      return [{ type: "result", result: obj.data.content }];
    }
    if (obj.type === "session.usage_checkpoint") {
      return contextWindowEvent(
        obj.data?.accountingSnapshot?.lastCallInputTokens
      );
    }
    if (obj.type === "result" && typeof obj.sessionId === "string") {
      return sessionIdEvent(obj.sessionId);
    }
    if (obj.type === "error" || obj.type === "agent_error") {
      const msg = extractErrorMessage(obj);
      return msg ? [{ type: "error", message: msg }] : [];
    }
  } catch {
  }
  return [];
};
var makeCopilotSessionStorage = (options) => {
  const hostDir = options?.sessionStorage?.hostSessionsDir ?? copilotHostSessionsDir();
  const sandboxDirOverride = options?.sessionStorage?.sandboxSessionsDir;
  const hostPath = (id) => join(hostDir, id, "events.jsonl");
  return {
    ...makeSessionFileStorage({
      hostRoot: hostDir,
      hostPath: (_cwd, id) => hostPath(id),
      hostPathsById: (id) => [hostPath(id)],
      sandboxPath: (_cwd, id, dirs) => copilotSessionPath(
        sandboxDirOverride ?? posix.join(dirs.home, ".copilot", "session-state"),
        id
      ),
      rewrite: transferCopilotSession
    }),
    canFork: false
  };
};
var copilotEffortFlag = (effort) => effort ? ` --reasoning-effort ${effort}` : "";
var copilot = (model, options) => ({
  name: "copilot",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makeCopilotSessionStorage(options),
  buildPrintCommand({
    prompt,
    dangerouslySkipPermissions,
    resumeSession,
    forkSession
  }) {
    if (resumeSession !== void 0 && forkSession === true) {
      throw new ForkNotSupportedError({
        message: "copilot cannot fork a session: its CLI resumes but has no fork. Use resume() to continue the session in place.",
        agentProvider: "copilot"
      });
    }
    const allowAll = dangerouslySkipPermissions ? " --allow-all-tools" : "";
    const resumeFlag = resumeSession === void 0 ? "" : ` --resume=${shellEscape(resumeSession)}`;
    return {
      command: `copilot --output-format json --model ${shellEscape(model)}${allowAll}${copilotEffortFlag(options?.effort)}${resumeFlag}${renderExtraArgs(options?.extraArgs)}`,
      stdin: prompt
    };
  },
  buildInteractiveArgs({ prompt }) {
    const args = ["copilot", "--model", model];
    if (prompt) args.push("-i", prompt);
    return args;
  },
  parseStreamLine(line) {
    return parseCopilotStreamLine(line);
  }
});
var fieldOf = (value, key) => typeof value === "object" && value !== null ? Reflect.get(value, key) : void 0;
var stringFieldOf = (value, key) => {
  const field = fieldOf(value, key);
  return typeof field === "string" ? field : void 0;
};
var VIBE_TOOL_CALLS = /* @__PURE__ */ new Map([
  ["shell", { name: "Bash", field: "command" }],
  ["web_search", { name: "WebSearch", field: "query" }],
  ["web_fetch", { name: "WebFetch", field: "url" }],
  ["subagent", { name: "Agent", field: "task" }],
  ["skill", { name: "Skill", field: "name" }]
]);
var parseVibeEffect = (entry) => {
  const detail = fieldOf(entry, "detail");
  const kind = stringFieldOf(detail, "kind");
  const tool = kind === void 0 ? void 0 : VIBE_TOOL_CALLS.get(kind);
  if (tool === void 0) return [];
  const args = stringFieldOf(fieldOf(detail, "input"), tool.field);
  return args === void 0 ? [] : [{ type: "tool_call", name: tool.name, args }];
};
var vibeMessageText = (entry) => {
  const content = fieldOf(entry, "content");
  if (!Array.isArray(content)) return "";
  return content.filter((block) => stringFieldOf(block, "type") === "text").map((block) => stringFieldOf(block, "text") ?? "").join("\n\n");
};
var parseVibeAssistantMessage = (entry) => {
  if (stringFieldOf(fieldOf(entry, "outcome"), "type") === "discarded") {
    return [];
  }
  const text = vibeMessageText(entry);
  return text.trim() === "" ? [] : [
    { type: "text", text },
    { type: "result", result: text }
  ];
};
var parseVibeMessage = (entry) => {
  const role = stringFieldOf(entry, "role");
  if (role === "assistant") return parseVibeAssistantMessage(entry);
  const sessionId = stringFieldOf(entry, "sessionId");
  return role === "user" && sessionId !== void 0 ? sessionIdEvent(sessionId) : [];
};
var parseVibeStreamLine = (line) => {
  if (!line.startsWith("{")) return [];
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return [];
  }
  const type = stringFieldOf(entry, "type");
  if (type === "message") return parseVibeMessage(entry);
  if (type === "effect") return parseVibeEffect(entry);
  return [];
};
var vibeInterchange = (store) => ({
  export: (id, path) => `cd ${shellEscape(store)} && tar -cf ${shellEscape(path)} ${shellEscape(`unified/${id}`)}$(test -d plugins && printf ' plugins')`,
  import: (_id, path) => `mkdir -p ${shellEscape(store)} && tar -xf ${shellEscape(path)} -C ${shellEscape(store)}`
});
var makeVibeSessionStorage = (options) => {
  const hostDir = options?.sessionStorage?.hostSessionsDir ?? vibeHostSessionsDir();
  const storeOverride = options?.sessionStorage?.sandboxSessionsDir;
  const hostPath = (id) => join(hostDir, `${id}.tar`);
  const store = (home) => storeOverride ?? posix.join(home, ".vibe", "logs", "session");
  return {
    ...makeSessionFileStorage({
      hostRoot: hostDir,
      hostPath: (_cwd, id) => hostPath(id),
      // A no-sandbox run resumes from Vibe's own store on the host.
      hostPathsById: (id) => [hostPath(id), vibeHostSessionDir(id)],
      sandboxPath: (_cwd, id, dirs) => posix.join(dirs.tmp, `${id}.tar`),
      sandboxInterchange: (handle) => Promise.resolve(vibeInterchange(store(sandboxDirsOf(handle).home)))
    }),
    canFork: false
  };
};
var vibeSessionFlags = (model, options, resumeSession) => {
  if (resumeSession !== void 0) {
    return ` --resume ${shellEscape(resumeSession)}`;
  }
  const thinking = options?.thinking === void 0 ? "" : ` --thinking ${options.thinking}`;
  return ` --model ${shellEscape(model)}${thinking} --session-id ${crypto.randomUUID()}`;
};
var buildVibePrintCommand = (model, options, {
  prompt,
  dangerouslySkipPermissions,
  resumeSession,
  forkSession
}) => {
  if (resumeSession !== void 0 && forkSession === true) {
    throw new ForkNotSupportedError({
      message: "vibe cannot fork a session: its CLI resumes but has no fork. Use resume() to continue the session in place.",
      agentProvider: "vibe"
    });
  }
  const autoApprove = dangerouslySkipPermissions ? " --auto-approve" : "";
  return {
    command: `vibe -p --output streaming --trust${autoApprove}${vibeSessionFlags(model, options, resumeSession)}${renderExtraArgs(options?.extraArgs)}`,
    stdin: prompt
  };
};
var vibe = (model, options) => ({
  name: "vibe",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makeVibeSessionStorage(options),
  buildPrintCommand(commandOptions) {
    return buildVibePrintCommand(model, options, commandOptions);
  },
  buildInteractiveArgs({
    prompt,
    dangerouslySkipPermissions
  }) {
    const args = ["vibe", "--model", model];
    if (options?.thinking !== void 0) {
      args.push("--thinking", options.thinking);
    }
    if (dangerouslySkipPermissions) args.push("--auto-approve");
    args.push("--trust");
    if (prompt) args.push(prompt);
    return args;
  },
  parseStreamLine(line) {
    return parseVibeStreamLine(line);
  }
});
var buildClaudePrintCommand = (model, options, {
  prompt,
  dangerouslySkipPermissions,
  resumeSession,
  forkSession
}) => {
  const skipPermissionsFlag = dangerouslySkipPermissions ? " --dangerously-skip-permissions" : "";
  const permissionFlag = options?.permissionMode ? ` --permission-mode ${options.permissionMode}` : skipPermissionsFlag;
  const effortFlag = options?.effort ? ` --effort ${options.effort}` : "";
  const maxTurnsFlag = options?.maxTurns === void 0 ? "" : ` --max-turns ${options.maxTurns}`;
  const maxBudgetFlag = options?.maxBudgetUsd === void 0 ? "" : ` --max-budget-usd ${options.maxBudgetUsd}`;
  const resumeFlag = resumeSession ? ` --resume ${shellEscape(resumeSession)}` : "";
  const forkFlag = resumeSession && forkSession ? " --fork-session" : "";
  const configFlag = renderExtraArgs(claudeCodeConfigArgs(options?.config));
  return {
    command: `claude --print --verbose${permissionFlag} --output-format stream-json --model ${shellEscape(model)}${effortFlag}${maxTurnsFlag}${maxBudgetFlag}${resumeFlag}${forkFlag}${configFlag}${renderExtraArgs(options?.extraArgs)}`,
    stdin: prompt
  };
};
var parseClaudeSessionUsage = (content) => {
  const lines = content.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line.startsWith("{")) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type === "assistant" && obj.message?.usage) {
        const u = obj.message.usage;
        if (typeof u.input_tokens === "number" && typeof u.cache_creation_input_tokens === "number" && typeof u.cache_read_input_tokens === "number" && typeof u.output_tokens === "number") {
          return {
            inputTokens: u.input_tokens,
            cacheCreationInputTokens: u.cache_creation_input_tokens,
            cacheReadInputTokens: u.cache_read_input_tokens,
            outputTokens: u.output_tokens
          };
        }
      }
    } catch {
    }
  }
  return void 0;
};
var validateClaudeLimits = (options) => {
  const budget = options?.maxBudgetUsd;
  if (budget !== void 0 && !(Number.isFinite(budget) && budget > 0)) {
    throw new Error(
      `claudeCode(): maxBudgetUsd must be a positive, finite number of US dollars. Received: ${budget}`
    );
  }
  const turns = options?.maxTurns;
  if (turns !== void 0 && !(Number.isInteger(turns) && turns > 0)) {
    throw new Error(
      `claudeCode(): maxTurns must be a positive integer. Received: ${turns}`
    );
  }
};
var makeClaudeCodeProvider = (model, options) => ({
  name: "claude-code",
  env: options?.env ?? {},
  captureSessions: options?.captureSessions ?? true,
  sessionStorage: makeClaudeSessionStorage(options),
  buildPrintCommand(commandOptions) {
    return buildClaudePrintCommand(model, options, commandOptions);
  },
  buildInteractiveArgs({
    prompt,
    dangerouslySkipPermissions
  }) {
    const args = ["claude"];
    if (options?.permissionMode) {
      args.push("--permission-mode", options.permissionMode);
    } else if (dangerouslySkipPermissions) {
      args.push("--dangerously-skip-permissions");
    }
    args.push("--model", model);
    if (options?.effort) args.push("--effort", options.effort);
    if (prompt) args.push(prompt);
    return args;
  },
  parseStreamLine(line) {
    return [...parseStreamJsonLine(line), ...parseClaudeContextWindow(line)];
  },
  parseSessionUsage(content) {
    return parseClaudeSessionUsage(content);
  }
});
var claudeCode = (model, options) => {
  validateClaudeLimits(options);
  assertNoOwnedClaudeCodeKeys(options?.config);
  return makeClaudeCodeProvider(model, options);
};

export { claudeCode, claudeHostSessionPath, claudeSandboxSessionPath, codex, copilot, cursor, encodeProjectPath, findClaudeSessionOnHost, findCodexSessionOnHost, opencode, pi, shellEscape, transferClaudeSession, transferCodexSession, vibe };
//# sourceMappingURL=chunk-CEEPO5UG.js.map
//# sourceMappingURL=chunk-CEEPO5UG.js.map