import { createRequire } from 'node:module';
import { noSandbox } from './chunk-C6B7FQXW.js';
import { Display, getCurrentBranch, generateTempBranchName, pruneStale, create, release, copyToWorktree, runHostHooks, startSandbox, resolveGitMounts, resolveNewWorktreeGitMounts, remove, syncOut, withSandboxLifecycle, checkWorktreeChanges, ClackDisplay, checkOutSubmodulesFor, DEFAULT_WORKTREE_CREATION_MS, deleteTempBranchIfUnused, startIsolatedSandbox, formatErrorMessage, startBindMountSandbox, FileDisplay, reuseSandboxFactoryLayer, SandboxFactory, withCommits, WorktreeDockerSandboxFactory, SandboxConfig, execOk, SilentDisplay } from './chunk-UTSCQRNO.js';
import './chunk-F5H5UOW2.js';
import { assertInteractiveSupported, NodeContext_exports, NodeFileSystem_exports } from './chunk-Z35LLODD.js';
export { NativeInteractiveNotSupportedError, NativeSandboxUnavailableError } from './chunk-Z35LLODD.js';
import './chunk-TLX7AORR.js';
import { patchGitMountsForWindows, SANDBOX_REPO_DIR, removeMountTempDirs, makeSandboxFromHandle } from './chunk-XGJKVL5J.js';
import './chunk-Z26UMIFH.js';
import { registerShutdown } from './chunk-EXYXBRCX.js';
import { shellEscape } from './chunk-CEEPO5UG.js';
export { claudeCode, claudeHostSessionPath, claudeSandboxSessionPath, codex, copilot, cursor, encodeProjectPath, findClaudeSessionOnHost, findCodexSessionOnHost, opencode, pi, transferClaudeSession, transferCodexSession, vibe } from './chunk-CEEPO5UG.js';
import { AgentError, CwdError, SyncOutPathError, resolveCwd, PromptError, FileSystem_exports, SessionCaptureError, AgentIdleTimeoutError, ForkNotSupportedError, PromptExpansionTimeoutError, WorktreeError } from './chunk-GU7NJ46V.js';
import { Context_exports, Effect_exports, Runtime_exports, Cause_exports, Layer_exports, Deferred_exports, Fiber_exports, Clock_exports, Duration_exports, Option_exports, Ref_exports } from './chunk-ZE6M3BKM.js';
import './chunk-3ZXPZKGQ.js';
import './chunk-OFI4RFBL.js';
export { createBindMountSandboxProvider, createIsolatedSandboxProvider } from './chunk-3VQDYFOQ.js';
import './chunk-6NQPCXSG.js';
import { mkdirSync, appendFileSync, openSync, fstatSync, readSync, closeSync } from 'fs';
import path, { join } from 'path';
import { inspect, styleText } from 'util';
import * as clack from '@clack/prompts';

createRequire(import.meta.url);

// src/unwrapped.ts
var rethrowUnwrapped = (error) => {
  throw Runtime_exports.isFiberFailure(error) ? Cause_exports.squash(error[Runtime_exports.FiberFailureCauseId]) : error;
};
var unwrapping = (runPromise5) => (effect, options) => runPromise5(effect, options).catch(rethrowUnwrapped);

// src/resumePrecheck.ts
var assertForkSupported = (provider) => {
  if (provider.sessionStorage?.canFork === false) {
    throw new ForkNotSupportedError({
      message: `${provider.name} cannot fork a session: its CLI resumes but has no fork. Use resume() to continue the session in place.`,
      agentProvider: provider.name
    });
  }
};
var assertResumeSessionExists = async (params) => {
  const { provider, sandboxTag, hostRepoDir, resumeSession } = params;
  if (!provider.sessionStorage) {
    throw new Error(`${provider.name} does not support resumeSession`);
  }
  if (sandboxTag === "none") {
    const found = await provider.sessionStorage.findByIdOnHost(resumeSession);
    if (found.path === void 0) {
      throw new Error(
        `resumeSession "${resumeSession}" not found under ${found.searchedRoot}`
      );
    }
    return;
  }
  const exists = await provider.sessionStorage.existsOnHost(
    hostRepoDir,
    resumeSession
  );
  if (!exists) {
    const sessionPath = provider.sessionStorage.hostSessionFilePath(
      hostRepoDir,
      resumeSession
    );
    throw new Error(
      sessionPath === void 0 ? `resumeSession "${resumeSession}" not found` : `resumeSession "${resumeSession}" not found: expected session file at ${sessionPath}`
    );
  }
};

// src/AgentStreamEmitter.ts
var AgentStreamEmitter = class extends Context_exports.Tag(
  "@ai-hero/sandcastle/AgentStreamEmitter"
)() {
};
var agentStreamEmitterLayer = (onEvent) => Layer_exports.succeed(AgentStreamEmitter, {
  emit: onEvent ? (event) => Effect_exports.sync(() => {
    try {
      onEvent(event);
    } catch {
    }
  }) : () => Effect_exports.void
});

// src/PromptPreprocessor.ts
var PROMPT_EXPANSION_TIMEOUT_MS = 3e4;
var SHELL_BLOCK_MARKER = "";
var MARKED_SHELL_BLOCK_PATTERN = new RegExp(
  `!${SHELL_BLOCK_MARKER}\`([^\`]+)\``,
  "gu"
);
var expandBlock = (block, { sandbox, sandboxRepoDir: cwd }, timeoutMs) => Effect_exports.gen(function* () {
  const { command } = block;
  const start = yield* Clock_exports.currentTimeMillis;
  const maybeResult = yield* sandbox.exec(command, { cwd }).pipe(Effect_exports.timeoutOption(Duration_exports.millis(timeoutMs)));
  if (Option_exports.isNone(maybeResult)) {
    const elapsedMs = (yield* Clock_exports.currentTimeMillis) - start;
    return yield* new PromptExpansionTimeoutError({
      message: `Shell expression \`${command}\` timed out after ${elapsedMs}ms`,
      timeoutMs,
      expression: command,
      elapsedMs
    });
  }
  const execResult = maybeResult.value;
  if (execResult.exitCode !== 0) {
    return yield* new PromptError({
      message: `Command \`${command}\` exited with code ${execResult.exitCode}: ${execResult.stderr}`,
      exitCode: execResult.exitCode
    });
  }
  return { ...block, output: execResult.stdout.trimEnd() };
});
var spliceOutputs = (prompt, expanded) => {
  let result = "";
  let cursor2 = 0;
  for (const { index, text: text2, output } of expanded) {
    result += prompt.slice(cursor2, index) + output;
    cursor2 = index + text2.length;
  }
  result += prompt.slice(cursor2);
  return result.replaceAll(SHELL_BLOCK_MARKER, "");
};
var preprocessPrompt = (prompt, target, timeoutMs = PROMPT_EXPANSION_TIMEOUT_MS) => {
  const blocks = [...prompt.matchAll(MARKED_SHELL_BLOCK_PATTERN)].map(
    (match) => ({
      text: match[0],
      command: match[1] ?? "",
      index: match.index
    })
  );
  if (blocks.length === 0) {
    return Effect_exports.succeed(prompt.replaceAll(SHELL_BLOCK_MARKER, ""));
  }
  return Effect_exports.gen(function* () {
    const display = yield* Display;
    return yield* display.taskLog(
      "Expanding shell expressions",
      (message) => Effect_exports.gen(function* () {
        const expanded = yield* Effect_exports.all(
          blocks.map((block) => expandBlock(block, target, timeoutMs)),
          { concurrency: "unbounded" }
        );
        for (const { command, output } of expanded) {
          const tokens = Math.ceil(output.length / 4);
          message(`${command} \u2192 ~${tokens} tokens`);
        }
        return spliceOutputs(prompt, expanded);
      })
    );
  });
};

// src/TextDeltaBuffer.ts
var LENGTH_THRESHOLD = 80;
var DEBOUNCE_MS = 50;
var SENTENCE_BOUNDARY_RE = /[.!?] $/u;
var TextDeltaBuffer = class {
  buffer = "";
  timer = null;
  onFlush;
  constructor(onFlush) {
    this.onFlush = onFlush;
  }
  write(text2) {
    if (text2.length === 0) {
      return;
    }
    this.buffer += text2;
    this.clearTimer();
    if (this.shouldFlush()) {
      this.doFlush();
      return;
    }
    this.timer = setTimeout(() => {
      this.doFlush();
    }, DEBOUNCE_MS);
  }
  /** Force-flush any buffered text. */
  flush() {
    this.clearTimer();
    this.doFlush();
  }
  /** Flush remaining buffer and clean up. */
  dispose() {
    this.flush();
  }
  shouldFlush() {
    if (this.buffer.includes("\n")) {
      return true;
    }
    if (SENTENCE_BOUNDARY_RE.test(this.buffer)) {
      return true;
    }
    if (this.buffer.length >= LENGTH_THRESHOLD) {
      return true;
    }
    return false;
  }
  doFlush() {
    if (this.buffer.length === 0) {
      return;
    }
    const text2 = this.buffer;
    this.buffer = "";
    this.onFlush(text2);
  }
  clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
};

// src/ContextWindow.ts
var formatContextWindow = (contextWindow) => {
  const used = `${Math.ceil(contextWindow.tokens / 1e3)}k`;
  return contextWindow.limit === void 0 ? used : `${used} / ${Math.floor(contextWindow.limit / 1e3)}k`;
};
var buildContextWindowLines = (iterations) => iterations.flatMap(
  (it) => it.contextWindow ? [`Context window: ${formatContextWindow(it.contextWindow)}`] : []
);

// src/Orchestrator.ts
var IDLE_WARNING_INTERVAL_MS = 6e4;
var invokeAgent = (sandbox, sandboxRepoDir, prompt, provider, idleTimeoutMs, completionTimeoutMs, completionSignals, onText, onToolCall, onRawLine, onIdleWarning, onCompletionTimeout, onContextWindow, idleWarningIntervalMs = IDLE_WARNING_INTERVAL_MS, resumeSession, forkSession, signal, bindMountHandle) => Effect_exports.gen(function* () {
  let resultText = "";
  let streamError;
  let failureDetail;
  let sessionId;
  let unusableSessionId;
  const streamSession = () => sessionId === void 0 || sessionId === "" ? {} : { sessionId };
  let usage;
  let limitStop;
  let accumulatedOutput = "";
  const getResult = (fallback) => {
    if (resultText !== "" && accumulatedOutput.endsWith(resultText)) {
      return accumulatedOutput;
    }
    return resultText === "" ? fallback : resultText;
  };
  const timeoutSignal = yield* Deferred_exports.make();
  const completionTimeoutDeferred = yield* Deferred_exports.make();
  const runFork = Runtime_exports.runFork(yield* Effect_exports.runtime());
  let timeoutFiber = null;
  let completionDetected = false;
  let warningFiber = null;
  let idleMinuteCounter = 0;
  let settled = false;
  const interruptFiber = (fiber) => {
    if (fiber !== null) {
      runFork(Fiber_exports.interrupt(fiber));
    }
  };
  const startWarningInterval = () => {
    interruptFiber(warningFiber);
    idleMinuteCounter = 0;
    warningFiber = runFork(
      Effect_exports.gen(function* () {
        while (true) {
          yield* Effect_exports.sleep(Duration_exports.millis(idleWarningIntervalMs));
          idleMinuteCounter++;
          onIdleWarning(idleMinuteCounter);
        }
      })
    );
  };
  const resetTimer = () => {
    interruptFiber(timeoutFiber);
    if (completionDetected) {
      timeoutFiber = runFork(
        Effect_exports.gen(function* () {
          yield* Effect_exports.sleep(Duration_exports.millis(completionTimeoutMs));
          onCompletionTimeout(completionTimeoutMs);
          yield* Deferred_exports.succeed(completionTimeoutDeferred, {
            result: getResult(accumulatedOutput),
            sessionId,
            unusableSessionId,
            usage
          });
        })
      );
    } else {
      timeoutFiber = runFork(
        Effect_exports.gen(function* () {
          yield* Effect_exports.sleep(Duration_exports.millis(idleTimeoutMs));
          yield* Deferred_exports.fail(
            timeoutSignal,
            new AgentIdleTimeoutError({
              message: `Agent idle for ${idleTimeoutMs / 1e3} seconds \u2014 no output received. Increase the idleTimeoutSeconds option to allow longer silences.`,
              timeoutMs: idleTimeoutMs,
              ...streamSession()
            })
          );
        })
      );
      startWarningInterval();
    }
  };
  const abortDeferred = yield* Deferred_exports.make();
  let abortCleanup = null;
  if (signal) {
    if (signal.aborted) {
      return yield* Effect_exports.die(signal.reason);
    }
    const onAbort = () => {
      runFork(Deferred_exports.die(abortDeferred, signal.reason));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    abortCleanup = () => {
      signal.removeEventListener("abort", onAbort);
    };
  }
  resetTimer();
  const applyParsed = (parsed) => {
    if (parsed.type === "text") {
      onText(parsed.text);
      accumulatedOutput += parsed.text;
    } else if (parsed.type === "context_window") {
      onContextWindow(parsed.contextWindow);
    } else if (parsed.type === "result") {
      resultText = parsed.result;
    } else if (parsed.type === "tool_call") {
      onToolCall(parsed.name, parsed.args);
    } else if (parsed.type === "session_id") {
      sessionId = parsed.sessionId;
      unusableSessionId = void 0;
    } else if (parsed.type === "unusable_session_id") {
      sessionId = void 0;
      unusableSessionId = parsed.sessionId;
    } else if (parsed.type === "usage") {
      usage = parsed.usage;
    } else if (parsed.type === "error") {
      streamError = parsed.message;
    } else if (parsed.type === "limit_stop") {
      limitStop = parsed.reason;
    } else if (parsed.type === "failure_detail") {
      failureDetail = parsed.message;
    }
  };
  const execEffect = Effect_exports.gen(function* () {
    const printCmd = provider.buildPrintCommand({
      prompt,
      dangerouslySkipPermissions: true,
      resumeSession,
      forkSession,
      sandbox: bindMountHandle
    });
    const execResult = yield* sandbox.exec(printCmd.command, {
      onLine: (line) => {
        if (settled) {
          return;
        }
        try {
          onRawLine(line);
        } catch {
        }
        for (const parsed of provider.parseStreamLine(line)) {
          applyParsed(parsed);
        }
        if (!completionDetected && completionSignals.some(
          (sig) => accumulatedOutput.includes(sig) || resultText.includes(sig)
        )) {
          completionDetected = true;
          interruptFiber(warningFiber);
          warningFiber = null;
        }
        resetTimer();
      },
      cwd: sandboxRepoDir,
      stdin: printCmd.stdin
    });
    if (limitStop !== void 0 && streamError === void 0) {
      return {
        result: getResult(execResult.stdout),
        sessionId,
        unusableSessionId,
        usage,
        limitStop
      };
    }
    if (execResult.exitCode !== 0) {
      let errorDetail = execResult.stderr;
      if (!errorDetail.trim()) {
        errorDetail = streamError ?? failureDetail ?? "";
      }
      if (!errorDetail.trim()) {
        errorDetail = resultText;
      }
      if (!errorDetail.trim()) {
        const lines = execResult.stdout.split("\n").filter((l) => l.trim());
        errorDetail = lines.slice(-20).join("\n");
      }
      return yield* new AgentError({
        message: `${provider.name} exited with code ${execResult.exitCode}:
${errorDetail}`,
        ...streamSession()
      });
    }
    if (streamError !== void 0) {
      return yield* new AgentError({
        message: `${provider.name} reported an error:
${streamError}`,
        ...streamSession()
      });
    }
    return {
      result: getResult(execResult.stdout),
      sessionId,
      unusableSessionId,
      usage
    };
  }).pipe(
    Effect_exports.ensuring(
      Effect_exports.sync(() => {
        interruptFiber(timeoutFiber);
        timeoutFiber = null;
        interruptFiber(warningFiber);
        warningFiber = null;
      })
    )
  );
  let raced = Effect_exports.raceFirst(execEffect, Deferred_exports.await(timeoutSignal));
  raced = Effect_exports.raceFirst(raced, Deferred_exports.await(completionTimeoutDeferred));
  if (signal) {
    raced = Effect_exports.raceFirst(raced, Deferred_exports.await(abortDeferred));
  }
  return yield* raced.pipe(
    Effect_exports.ensuring(
      Effect_exports.sync(() => {
        settled = true;
        abortCleanup?.();
        interruptFiber(timeoutFiber);
        timeoutFiber = null;
        interruptFiber(warningFiber);
        warningFiber = null;
      })
    )
  );
});
var withFailedSession = (error, session) => {
  const kept = {
    message: error.message,
    ...error.preservedWorktreePath === void 0 ? {} : { preservedWorktreePath: error.preservedWorktreePath },
    ...session === void 0 ? {} : { sessionId: session.sessionId },
    ...session?.sessionFilePath === void 0 ? {} : { sessionFilePath: session.sessionFilePath }
  };
  if (error instanceof AgentIdleTimeoutError) {
    return new AgentIdleTimeoutError({ ...kept, timeoutMs: error.timeoutMs });
  }
  return new AgentError({
    ...kept,
    ...error.commits === void 0 ? {} : { commits: error.commits }
  });
};
var DEFAULT_COMPLETION_SIGNAL = "<promise>COMPLETE</promise>";
var DEFAULT_IDLE_TIMEOUT_SECONDS = 10 * 60;
var DEFAULT_COMPLETION_TIMEOUT_SECONDS = 60;
var orchestrate = (options) => {
  const idleTimeoutMs = (options.idleTimeoutSeconds ?? DEFAULT_IDLE_TIMEOUT_SECONDS) * 1e3;
  const completionTimeoutMs = (options.completionTimeoutSeconds ?? DEFAULT_COMPLETION_TIMEOUT_SECONDS) * 1e3;
  return Effect_exports.gen(function* () {
    const factory = yield* SandboxFactory;
    const display = yield* Display;
    const streamEmitter = yield* AgentStreamEmitter;
    const runFork = Runtime_exports.runFork(yield* Effect_exports.runtime());
    const { hostRepoDir, iterations, hooks, prompt, branch, provider } = options;
    const { sessionStorage } = provider;
    let completionSignals;
    if (options.completionSignal === void 0) {
      completionSignals = [DEFAULT_COMPLETION_SIGNAL];
    } else if (Array.isArray(options.completionSignal)) {
      completionSignals = options.completionSignal;
    } else {
      completionSignals = [options.completionSignal];
    }
    const label = (msg) => options.name !== void 0 && options.name !== "" ? `[${options.name}] ${msg}` : msg;
    const allCommits = [];
    const allIterations = [];
    let allStdout = "";
    let resolvedBranch = "";
    let iterationPreservedPath;
    const checkAbort = () => options.signal?.aborted === true ? Effect_exports.die(options.signal.reason) : Effect_exports.void;
    for (let i = 1; i <= iterations; i++) {
      yield* checkAbort();
      yield* display.status(label(`Iteration ${i}/${iterations}`), "info");
      const sandboxResult = yield* factory.withSandbox(
        ({ hostWorktreePath, sandboxRepoPath, applyToHost, bindMountHandle }, sandbox) => withSandboxLifecycle(
          {
            hostRepoDir,
            sandboxRepoDir: sandboxRepoPath,
            hooks,
            branch,
            hostWorktreePath,
            applyToHost,
            signal: options.signal,
            timeouts: options.timeouts,
            keepSourceBranch: options.keepSourceBranch
          },
          sandbox,
          (ctx) => Effect_exports.gen(function* () {
            const prepare = provider.prepareSandbox;
            if (bindMountHandle && prepare !== void 0) {
              yield* Effect_exports.promise(() => prepare(bindMountHandle));
            }
            const iterationResumeSession = i === 1 ? options.resumeSession : void 0;
            const iterationForkSession = i === 1 ? options.forkSession : void 0;
            if (iterationResumeSession !== void 0 && iterationResumeSession !== "" && bindMountHandle && sessionStorage) {
              yield* display.status(label("Resuming session"), "info");
              yield* Effect_exports.tryPromise({
                try: () => sessionStorage.resumeIntoSandbox({
                  hostCwd: hostRepoDir,
                  sandboxCwd: ctx.sandboxRepoDir,
                  sessionId: iterationResumeSession,
                  handle: bindMountHandle
                }),
                catch: (e) => new SessionCaptureError({
                  message: `Session resume failed: ${e instanceof Error ? e.message : String(e)}`,
                  sessionId: iterationResumeSession
                })
              });
            }
            const fullPrompt = options.skipPromptExpansion === true ? prompt : yield* preprocessPrompt(
              prompt,
              ctx,
              options.timeouts?.promptExpansionMs
            );
            yield* display.status(label("Agent started"), "success");
            const pendingOutput = /* @__PURE__ */ new Set();
            const forkOutput = (effect) => {
              const fiber = runFork(effect);
              pendingOutput.add(fiber);
              fiber.addObserver(() => {
                pendingOutput.delete(fiber);
              });
            };
            const textBuffer = new TextDeltaBuffer((chunk) => {
              forkOutput(display.textChunk(chunk));
              forkOutput(
                streamEmitter.emit({
                  type: "text",
                  message: chunk,
                  iteration: i,
                  timestamp: /* @__PURE__ */ new Date()
                })
              );
            });
            const onText = (text2) => {
              textBuffer.write(text2);
            };
            const onToolCall = (name, formattedArgs) => {
              textBuffer.flush();
              forkOutput(display.toolCall(name, formattedArgs));
              forkOutput(
                streamEmitter.emit({
                  type: "toolCall",
                  name,
                  formattedArgs,
                  iteration: i,
                  timestamp: /* @__PURE__ */ new Date()
                })
              );
            };
            const onRawLine = (line) => {
              forkOutput(
                streamEmitter.emit({
                  type: "raw",
                  line,
                  iteration: i,
                  timestamp: /* @__PURE__ */ new Date()
                })
              );
            };
            const onIdleWarning = (minutes) => {
              const msg = minutes === 1 ? "Agent idle for 1 minute" : `Agent idle for ${minutes} minutes`;
              forkOutput(display.status(label(msg), "warn"));
            };
            const onCompletionTimeout = (timeoutMs) => {
              forkOutput(
                display.status(
                  label(
                    `Completion signal seen but agent process is hanging \u2014 force-completing after ${timeoutMs / 1e3}s grace window.`
                  ),
                  "warn"
                )
              );
            };
            let contextWindow;
            const onContextWindow = (cw) => {
              contextWindow = cw;
            };
            const keepFailedSession = (error) => Effect_exports.gen(function* () {
              const failedSessionId = error.sessionId;
              if (!provider.captureSessions || !sessionStorage || failedSessionId === void 0 || failedSessionId === "" || !bindMountHandle) {
                return withFailedSession(error, void 0);
              }
              yield* display.status(label("Capturing session"), "info");
              const captured = yield* Effect_exports.tryPromise(
                () => sessionStorage.captureToHost({
                  hostCwd: hostRepoDir,
                  sandboxCwd: ctx.sandboxRepoDir,
                  sessionId: failedSessionId,
                  handle: bindMountHandle
                })
              ).pipe(
                Effect_exports.as(true),
                Effect_exports.catchAllCause(() => Effect_exports.succeed(false))
              );
              if (!captured) {
                return withFailedSession(error, void 0);
              }
              const failedSessionFile = sessionStorage.hostSessionFilePath(
                hostRepoDir,
                failedSessionId
              );
              if (failedSessionFile !== void 0) {
                yield* display.status(
                  label(`Session captured: ${failedSessionFile}`),
                  "info"
                );
              }
              return withFailedSession(error, {
                sessionId: failedSessionId,
                ...failedSessionFile === void 0 ? {} : { sessionFilePath: failedSessionFile }
              });
            });
            const {
              result: agentOutput,
              sessionId,
              unusableSessionId,
              usage: streamUsage,
              limitStop
            } = yield* invokeAgent(
              ctx.sandbox,
              ctx.sandboxRepoDir,
              fullPrompt,
              provider,
              idleTimeoutMs,
              completionTimeoutMs,
              completionSignals,
              onText,
              onToolCall,
              onRawLine,
              onIdleWarning,
              onCompletionTimeout,
              onContextWindow,
              options._idleWarningIntervalMs,
              iterationResumeSession,
              iterationForkSession,
              options.signal,
              bindMountHandle
            ).pipe(
              // On every exit, abort included: flush the buffered text
              // deltas, then wait for the output forked so far.
              Effect_exports.ensuring(
                Effect_exports.suspend(() => {
                  textBuffer.dispose();
                  return Fiber_exports.awaitAll([...pendingOutput]);
                })
              ),
              Effect_exports.catchAll(
                (error) => error instanceof AgentError || error instanceof AgentIdleTimeoutError ? keepFailedSession(error).pipe(
                  Effect_exports.tap(
                    (failed) => display.status(
                      label(`Error: ${failed.message}`),
                      "error"
                    )
                  ),
                  Effect_exports.flatMap(Effect_exports.fail)
                ) : Effect_exports.fail(error)
              )
            );
            yield* display.status(label("Agent stopped"), "info");
            if (limitStop !== void 0) {
              yield* display.status(
                label(
                  limitStop === "max-turns" ? "Agent reached its turn limit (maxTurns)" : "Agent reached its budget limit (maxBudgetUsd)"
                ),
                "warn"
              );
            }
            let sessionFilePath;
            let usage = streamUsage;
            if (unusableSessionId !== void 0 && provider.captureSessions && sessionStorage && bindMountHandle) {
              return yield* new SessionCaptureError({
                message: "Session capture failed: the agent's session id isn't a plain file name, so Sandcastle captured nothing.",
                sessionId: unusableSessionId
              });
            }
            if (provider.captureSessions && sessionStorage && sessionId !== void 0 && sessionId !== "" && bindMountHandle) {
              yield* display.status(label("Capturing session"), "info");
              yield* Effect_exports.tryPromise({
                try: () => sessionStorage.captureToHost({
                  hostCwd: hostRepoDir,
                  sandboxCwd: ctx.sandboxRepoDir,
                  sessionId,
                  handle: bindMountHandle
                }),
                catch: (e) => new SessionCaptureError({
                  message: `Session capture failed: ${e instanceof Error ? e.message : String(e)}`,
                  sessionId
                })
              });
              sessionFilePath = sessionStorage.hostSessionFilePath(
                hostRepoDir,
                sessionId
              );
              if (provider.parseSessionUsage || provider.parseSessionContextWindow) {
                const content = yield* Effect_exports.promise(
                  () => sessionStorage.readHostSession(hostRepoDir, sessionId).catch(() => void 0)
                );
                if (content !== void 0 && content !== "") {
                  const parsedUsage = provider.parseSessionUsage?.(content);
                  if (parsedUsage) {
                    usage = parsedUsage;
                  }
                  const parsedContextWindow = provider.parseSessionContextWindow?.(content);
                  if (parsedContextWindow) {
                    contextWindow = parsedContextWindow;
                  }
                }
              }
            }
            const matchedSignal = completionSignals.find(
              (sig) => agentOutput.includes(sig)
            );
            let stopReason = "exited";
            if (matchedSignal !== void 0) {
              stopReason = "completion-signal";
            } else if (limitStop !== void 0) {
              stopReason = limitStop;
            }
            return {
              completionSignal: matchedSignal,
              stopReason,
              stdout: agentOutput,
              sessionId,
              sessionFilePath,
              usage,
              contextWindow
            };
          })
        )
      ).pipe(
        // The error lists the run's commits, as the result would have: the
        // earlier iterations' commits, then the failed iteration's.
        Effect_exports.mapError(
          (error) => error instanceof AgentError && error.commits !== void 0 && allCommits.length > 0 ? withCommits(error, [...allCommits, ...error.commits]) : error
        ),
        // A failed iteration ends the run before run() prints the context
        // window lines, so print the completed iterations' lines here.
        Effect_exports.tapError(
          () => Effect_exports.forEach(
            buildContextWindowLines(allIterations),
            (line) => display.text(line)
          )
        )
      );
      const lifecycleResult = sandboxResult.value;
      iterationPreservedPath = sandboxResult.preservedWorktreePath;
      allCommits.push(...lifecycleResult.commits);
      allStdout += lifecycleResult.result.stdout;
      resolvedBranch = lifecycleResult.branch;
      allIterations.push({
        sessionId: lifecycleResult.result.sessionId,
        sessionFilePath: lifecycleResult.result.sessionFilePath,
        usage: lifecycleResult.result.usage,
        contextWindow: lifecycleResult.result.contextWindow,
        stopReason: lifecycleResult.result.stopReason
      });
      if (lifecycleResult.result.completionSignal !== void 0) {
        yield* display.status(
          label(`Agent signaled completion after ${i} iteration(s).`),
          "success"
        );
        return {
          iterations: allIterations,
          completionSignal: lifecycleResult.result.completionSignal,
          stdout: allStdout,
          commits: allCommits,
          branch: resolvedBranch,
          preservedWorktreePath: iterationPreservedPath
        };
      }
    }
    yield* display.status(
      label(`Reached max iterations (${iterations}).`),
      "info"
    );
    return {
      iterations: allIterations,
      completionSignal: void 0,
      stdout: allStdout,
      commits: allCommits,
      branch: resolvedBranch,
      preservedWorktreePath: iterationPreservedPath
    };
  });
};

// src/PromptResolver.ts
var resolvePrompt = (options) => {
  const { prompt, promptFile } = options;
  if (prompt !== void 0 && promptFile !== void 0) {
    return Effect_exports.fail(
      new PromptError({
        message: "Cannot provide both prompt and promptFile"
      })
    );
  }
  if (prompt !== void 0) {
    return Effect_exports.succeed({ text: prompt, source: "inline" });
  }
  if (promptFile === void 0) {
    return Effect_exports.fail(
      new PromptError({
        message: "Must provide either prompt or promptFile. Pass prompt: '...' or promptFile: './.sandcastle/prompt.md' to run()."
      })
    );
  }
  return Effect_exports.gen(function* () {
    const fs = yield* FileSystem_exports.FileSystem;
    const text2 = yield* fs.readFileString(promptFile).pipe(
      Effect_exports.mapError(
        (e) => new PromptError({
          message: `Failed to read prompt from ${promptFile}: ${String(e)}`
        })
      )
    );
    return { text: text2, source: "template" };
  });
};
var ESCAPES = {
  n: "\n",
  r: "\r",
  t: "	",
  "\\": "\\"
};
var unquote = (value) => {
  const isDoubleQuoted = value.length >= 2 && value.startsWith('"') && value.at(-1) === '"';
  const isSingleQuoted = value.length >= 2 && value.startsWith("'") && value.at(-1) === "'";
  if (isSingleQuoted) {
    return value.slice(1, -1);
  }
  if (!isDoubleQuoted) {
    return value;
  }
  return value.slice(1, -1).replaceAll(/\\(?<escape>[nrt\\])/gu, (_, ch) => ESCAPES[ch] ?? ch);
};
var parseEnvLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) {
    return void 0;
  }
  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) {
    return void 0;
  }
  const key = trimmed.slice(0, eqIndex).trim();
  return [key, unquote(trimmed.slice(eqIndex + 1).trim())];
};
var parseEnvFile = (filePath) => Effect_exports.gen(function* () {
  const fs = yield* FileSystem_exports.FileSystem;
  const content = yield* fs.readFileString(filePath).pipe(Effect_exports.catchAll(() => Effect_exports.succeed(null)));
  if (content === null) {
    return {};
  }
  const entries = content.split("\n").map((line) => parseEnvLine(line)).filter((entry) => entry !== void 0);
  return Object.fromEntries(entries);
});
var resolveEnv = (repoDir) => Effect_exports.gen(function* () {
  const sandcastleEnv = yield* parseEnvFile(
    join(repoDir, ".sandcastle", ".env")
  );
  const result = {};
  for (const [key, fileValue] of Object.entries(sandcastleEnv)) {
    const value = fileValue || (process.env[key] ?? "");
    if (value) {
      result[key] = value;
    }
  }
  return result;
});

// src/mergeProviderEnv.ts
var mergeProviderEnv = (options) => {
  const { resolvedEnv, agentProviderEnv, sandboxProviderEnv } = options;
  const agentKeys = Object.keys(agentProviderEnv);
  const sandboxKeys = new Set(Object.keys(sandboxProviderEnv));
  const overlapping = agentKeys.filter((k) => sandboxKeys.has(k));
  if (overlapping.length > 0) {
    throw new Error(
      `Overlapping env keys between agent provider and sandbox provider: ${overlapping.join(", ")}`
    );
  }
  return {
    ...resolvedEnv,
    ...sandboxProviderEnv,
    ...agentProviderEnv
  };
};

// src/PromptArgumentSubstitution.ts
var SHELL_BLOCK_PATTERN = /!`(?<command>[^`]+)`/gu;
var MARKED_SHELL_BLOCK_OPENING = `!${SHELL_BLOCK_MARKER}\``;
var MARKED_SHELL_BLOCK_PATTERN2 = new RegExp(
  `${MARKED_SHELL_BLOCK_OPENING}[^\`]+\``,
  "gu"
);
var BUILT_IN_PROMPT_ARG_KEYS = [
  "SOURCE_BRANCH",
  "TARGET_BRANCH"
];
var PLACEHOLDER_PATTERN = /\{\{\s*(?<key>[A-Za-z_][A-Za-z0-9_]*)\s*\}\}/gu;
var placeholderKeys = (text2) => [...text2.matchAll(PLACEHOLDER_PATTERN)].map((m) => m.groups?.["key"] ?? "");
var validateNoArgsWithInlinePrompt = (args) => {
  if (Object.keys(args).length === 0) {
    return Effect_exports.void;
  }
  return Effect_exports.fail(
    new PromptError({
      message: 'promptArgs is only supported with promptFile. Inline prompts (prompt: "...") are passed to the agent as-is \u2014 interpolate values directly in JavaScript, or switch to promptFile to use {{KEY}} substitution.'
    })
  );
};
var validateNoBuiltInArgOverride = (args) => {
  for (const key of BUILT_IN_PROMPT_ARG_KEYS) {
    if (Object.hasOwn(args, key)) {
      return Effect_exports.fail(
        new PromptError({
          message: `"${key}" is a built-in prompt argument and cannot be overridden via promptArgs`
        })
      );
    }
  }
  return Effect_exports.void;
};
var findMissingPromptArgKeys = (prompt, providedArgs) => {
  const builtInSet = new Set(BUILT_IN_PROMPT_ARG_KEYS);
  const seen = /* @__PURE__ */ new Set();
  const missing = [];
  for (const key of placeholderKeys(prompt)) {
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    if (builtInSet.has(key)) {
      continue;
    }
    if (Object.hasOwn(providedArgs, key) && providedArgs[key] !== null && providedArgs[key] !== void 0) {
      continue;
    }
    missing.push(key);
  }
  return missing;
};
var HTML_COMMENT_PATTERN = /<!--[\s\S]*?(?:-->|$)/gu;
var markShellBlocks = (prompt) => {
  const commentRanges = [...prompt.matchAll(HTML_COMMENT_PATTERN)].map(
    (m) => [m.index, m.index + m[0].length]
  );
  return prompt.replaceAll(
    SHELL_BLOCK_PATTERN,
    (block, command, offset) => commentRanges.some(([start, end]) => offset >= start && offset < end) ? block : `!${SHELL_BLOCK_MARKER}\`${command}\``
  );
};
var sanitizeArgs = (args) => Object.fromEntries(
  Object.entries(args).map(([key, value]) => [
    key,
    typeof value === "string" ? value.replaceAll(SHELL_BLOCK_MARKER, "") : value
  ])
);
var checkReferencedArgs = (referencedKeys, args) => Effect_exports.gen(function* () {
  for (const key of referencedKeys) {
    if (!Object.hasOwn(args, key)) {
      return yield* new PromptError({
        message: `Prompt argument "{{${key}}}" has no matching value in promptArgs`
      });
    }
    const value = args[key];
    if (value === null || value === void 0) {
      return yield* new PromptError({
        message: `Prompt argument "{{${key}}}" has value ${value === null ? "null" : "undefined"} in promptArgs`
      });
    }
  }
});
var warnUnusedArgs = (args, referencedKeys, silentKeys) => Effect_exports.gen(function* () {
  const display = yield* Display;
  for (const key of Object.keys(args)) {
    if (!referencedKeys.has(key) && silentKeys?.has(key) !== true) {
      yield* display.status(
        `Prompt argument "${key}" was provided but not referenced in the prompt`,
        "warn"
      );
    }
  }
});
var quoteContextAfter = (command) => {
  let context = "unquoted";
  for (let i = 0; i < command.length; i += 1) {
    const c = command.charAt(i);
    if (context === "single") {
      context = c === "'" ? "unquoted" : "single";
    } else if (c === "\\") {
      i += 1;
    } else if (c === '"') {
      context = context === "double" ? "unquoted" : "double";
    } else if (c === "'" && context === "unquoted") {
      context = "single";
    }
  }
  return context;
};
var PLAIN_WORD = /^[\w@+=:,./-]+$/u;
var quoteForShell = (value, context) => {
  if (context === "single") {
    return value.replaceAll("'", String.raw`'\''`);
  }
  if (context === "double") {
    return value.replaceAll(/["$`\\]/gu, String.raw`\$&`);
  }
  return PLAIN_WORD.test(value) ? value : shellEscape(value);
};
var replacePlaceholders = (markedPrompt, args) => {
  const commandRanges = [
    ...markedPrompt.matchAll(MARKED_SHELL_BLOCK_PATTERN2)
  ].map(
    (m) => [
      m.index + MARKED_SHELL_BLOCK_OPENING.length,
      m.index + m[0].length - 1
    ]
  );
  return markedPrompt.replaceAll(
    PLACEHOLDER_PATTERN,
    (_match, key, offset) => {
      const value = String(args[key]);
      const range = commandRanges.find(
        ([start, end]) => offset >= start && offset < end
      );
      return range === void 0 ? value : quoteForShell(
        value,
        quoteContextAfter(markedPrompt.slice(range[0], offset))
      );
    }
  );
};
var substitutePromptArgs = (prompt, args, silentKeys) => {
  const markedPrompt = markShellBlocks(
    prompt.replaceAll(SHELL_BLOCK_MARKER, "")
  );
  const sanitizedArgs = sanitizeArgs(args);
  const keys = placeholderKeys(markedPrompt);
  if (keys.length === 0 && Object.keys(sanitizedArgs).length === 0) {
    return Effect_exports.succeed(markedPrompt);
  }
  return Effect_exports.gen(function* () {
    const referencedKeys = new Set(keys);
    yield* checkReferencedArgs(referencedKeys, sanitizedArgs);
    yield* warnUnusedArgs(sanitizedArgs, referencedKeys, silentKeys);
    return replacePlaceholders(markedPrompt, sanitizedArgs);
  });
};

// src/Output.ts
var Output = {
  /** Declare structured output parsed as JSON from an XML tag in the agent's stdout and validated against a schema. */
  object: (opts) => ({
    _tag: "object",
    tag: opts.tag,
    schema: opts.schema,
    maxRetries: opts.maxRetries
  }),
  /** Declare structured output read as trimmed text from an XML tag in the agent's stdout. */
  string: (opts) => ({
    _tag: "string",
    tag: opts.tag,
    maxRetries: opts.maxRetries
  })
};
var StructuredOutputError = class extends Error {
  tag;
  rawMatched;
  cause;
  commits;
  branch;
  preservedWorktreePath;
  /** Session ID of the iteration that produced the bad output, when available. */
  sessionId;
  /** Host path to the captured session JSONL, when the session was captured. */
  sessionFilePath;
  constructor(message, options) {
    super(message);
    this.name = "StructuredOutputError";
    this.tag = options.tag;
    this.rawMatched = options.rawMatched;
    this.cause = options.cause;
    this.commits = options.commits;
    this.branch = options.branch;
    this.preservedWorktreePath = options.preservedWorktreePath;
    this.sessionId = options.sessionId;
    this.sessionFilePath = options.sessionFilePath;
  }
};

// src/extractStructuredOutput.ts
var extractStructuredOutput = async (stdout, definition, context) => {
  if (definition._tag === "object") {
    return extractObject(stdout, definition, context);
  }
  return extractString(stdout, definition, context);
};
var extractObject = async (stdout, definition, context) => {
  const raw = findLastTagContent(stdout, definition.tag);
  if (raw === void 0) {
    throw new StructuredOutputError(
      `Structured output tag <${definition.tag}> not found in agent output`,
      { tag: definition.tag, rawMatched: void 0, ...context }
    );
  }
  const unwrapped = unwrapFences(raw.trim());
  let parsed;
  try {
    parsed = JSON.parse(unwrapped);
  } catch (error) {
    throw new StructuredOutputError(
      `Structured output tag <${definition.tag}> contains invalid JSON`,
      { tag: definition.tag, rawMatched: raw, cause: error, ...context }
    );
  }
  const result = await definition.schema["~standard"].validate(parsed);
  if (result.issues) {
    throw new StructuredOutputError(
      `Structured output tag <${definition.tag}> failed schema validation`,
      {
        tag: definition.tag,
        rawMatched: raw,
        cause: result.issues,
        ...context
      }
    );
  }
  return result.value;
};
var extractString = (stdout, definition, context) => {
  const raw = findLastTagContent(stdout, definition.tag);
  if (raw === void 0) {
    throw new StructuredOutputError(
      `Structured output tag <${definition.tag}> not found in agent output`,
      { tag: definition.tag, rawMatched: void 0, ...context }
    );
  }
  return raw.trim();
};
var findLastTagContent = (text2, tag) => {
  const openTag = `<${tag}>`;
  const closeTag = `</${tag}>`;
  let lastContent;
  let searchFrom = 0;
  while (true) {
    const openIdx = text2.indexOf(openTag, searchFrom);
    if (openIdx === -1) {
      break;
    }
    const contentStart = openIdx + openTag.length;
    const closeIdx = text2.indexOf(closeTag, contentStart);
    if (closeIdx === -1) {
      break;
    }
    lastContent = text2.slice(contentStart, closeIdx);
    searchFrom = closeIdx + closeTag.length;
  }
  return lastContent;
};
var unwrapFences = (text2) => {
  const fenced = /^```(?:json)?\s*\n(?<body>[\s\S]*?)\n\s*```\s*$/u.exec(text2)?.groups?.body;
  if (fenced !== void 0) {
    return fenced.trim();
  }
  return text2;
};
var TIMEOUTS_KEYS = [
  "worktreeCreationMs",
  "copyToWorktreeMs",
  "gitSetupMs",
  "commitCollectionMs",
  "mergeToHostMs",
  "promptExpansionMs"
];
var assertPositive = (name, unit, value) => {
  if (value === void 0) {
    return;
  }
  if (typeof value !== "number" || !(value > 0)) {
    throw new Error(
      `${name} must be a positive number of ${unit}. Received: ${inspect(value)}`
    );
  }
};
var validateTimeoutOptions = (options) => {
  assertPositive("idleTimeoutSeconds", "seconds", options.idleTimeoutSeconds);
  assertPositive(
    "completionTimeoutSeconds",
    "seconds",
    options.completionTimeoutSeconds
  );
  for (const key of TIMEOUTS_KEYS) {
    assertPositive(`timeouts.${key}`, "milliseconds", options.timeouts?.[key]);
  }
};

// src/headStrategy.ts
var assertHeadStrategyUsable = (options) => {
  if (options.sandbox.tag === "isolated") {
    throw new Error(
      "head branch strategy is not supported with isolated providers"
    );
  }
  if (options.copyToWorktree && options.copyToWorktree.length > 0) {
    throw new Error(
      "copyToWorktree is not supported with head branch strategy. In head mode the host working directory is bind-mounted directly."
    );
  }
};

// src/run.ts
var runPromise = unwrapping(Effect_exports.runPromise);
var describeParserCause = (cause) => {
  if (cause === void 0) {
    return "(no parser detail)";
  }
  if (typeof cause === "string") {
    return cause;
  }
  return JSON.stringify(cause, null, 2);
};
var buildStructuredOutputRetryFeedback = (error, retriesRemaining) => {
  const raw = error.rawMatched ?? "(no matching tag was emitted)";
  const cause = describeParserCause(error.cause);
  return `Your previous response did not produce valid structured output.

Retries remaining after this attempt: ${retriesRemaining}.

Problem:
${error.message}

Parser detail:
${cause}

Previous matched output:
${raw}

Emit only a corrected <${error.tag}> block. Do not change files or run commands.`;
};
var DEFAULT_MAX_ITERATIONS = 1;
var sanitizeBranchForFilename = (branch) => branch.replaceAll(/[/\\:*?"<>|]/gu, "-");
var printFileDisplayStartup = (options) => {
  const name = options.agentName ?? "Agent";
  const label = styleText("bold", `[${name}]`);
  const branchPart = options.branch !== void 0 && options.branch !== "" ? ` on branch ${options.branch}` : "";
  const hostRepoDir = options.hostRepoDir ?? process.cwd();
  const displayLogPath = hostRepoDir === process.cwd() ? path.relative(process.cwd(), options.logPath) : options.logPath;
  console.log(`${label} Started${branchPart}`);
  console.log(styleText("dim", `  tail -f ${displayLogPath}`));
};
var buildLogFilename = (resolvedBranch, targetBranch, name) => {
  const sanitized = sanitizeBranchForFilename(resolvedBranch);
  const nameSuffix = name !== void 0 && name !== "" ? `-${name.toLowerCase().replaceAll(/[^a-z0-9_.-]/gu, (char) => "-".repeat(char.length))}` : "";
  if (targetBranch !== void 0 && targetBranch !== "") {
    return `${sanitizeBranchForFilename(targetBranch)}-${sanitized}${nameSuffix}.log`;
  }
  return `${sanitized}${nameSuffix}.log`;
};
var buildRunSummaryRows = (options) => ({
  Agent: options.name ?? options.agentName,
  Sandbox: options.sandboxName,
  "Max iterations": String(options.maxIterations),
  Branch: options.branch
});
var buildCompletionMessage = (completionSignal, iterationsRun) => {
  if (completionSignal !== void 0) {
    return {
      message: `Run complete: agent finished after ${iterationsRun} iteration(s).`,
      severity: "success"
    };
  }
  return {
    message: `Run complete: reached ${iterationsRun} iteration(s) without completion signal.`,
    severity: "warn"
  };
};
var buildAgentStreamHandler = (logging) => {
  const userHandler = logging.type === "file" ? logging.onAgentStreamEvent : void 0;
  const verboseSink = logging.verbose === true ? buildVerboseRawLineSink(logging) : void 0;
  if (!userHandler && !verboseSink) {
    return void 0;
  }
  return (event) => {
    if (userHandler) {
      try {
        userHandler(event);
      } catch {
      }
    }
    if (verboseSink && event.type === "raw") {
      verboseSink(event.line);
    }
  };
};
var fileEndsMidLine = (filePath) => {
  let fd;
  try {
    fd = openSync(filePath, "r");
    const { size } = fstatSync(fd);
    if (size === 0) {
      return false;
    }
    const lastByte = Buffer.alloc(1);
    readSync(fd, lastByte, 0, 1, size - 1);
    return lastByte[0] !== 10;
  } catch {
    return false;
  } finally {
    if (fd !== void 0) {
      closeSync(fd);
    }
  }
};
var buildVerboseRawLineSink = (logging) => {
  if (logging.type === "file") {
    const logPath = logging.path;
    try {
      mkdirSync(path.dirname(logPath), { recursive: true });
    } catch {
    }
    return (line) => {
      try {
        const prefix = fileEndsMidLine(logPath) ? "\n" : "";
        appendFileSync(logPath, `${prefix + line}
`);
      } catch {
      }
    };
  }
  return (line) => {
    process.stdout.write(`${line}
`);
  };
};
var validateSessionOptions = (options, maxIterations) => {
  const isResuming = options.resumeSession !== void 0 && options.resumeSession !== "";
  if (isResuming && maxIterations > 1) {
    throw new Error(
      "resumeSession cannot be combined with maxIterations > 1. Resume applies to iteration 1 only; multi-iteration resume semantics are not supported."
    );
  }
  if (options.forkSession === true && !isResuming) {
    throw new Error(
      "forkSession requires resumeSession. Use RunResult.fork(prompt) to fork the last captured session."
    );
  }
  if (options.forkSession === true) {
    assertForkSupported(options.agent);
  }
  return isResuming;
};
var validateOutputOptions = (options, maxIterations) => {
  if (options.output && maxIterations !== 1) {
    throw new Error(
      "output requires maxIterations to be 1. Structured output is only supported for single-iteration runs."
    );
  }
  const outputMaxRetries = options.output?.maxRetries ?? 0;
  if (outputMaxRetries < 0 || !Number.isInteger(outputMaxRetries)) {
    throw new Error(
      `output.maxRetries must be a non-negative integer. Received: ${outputMaxRetries}`
    );
  }
  if (outputMaxRetries > 0 && !options.agent.sessionStorage) {
    throw new Error(
      `output.maxRetries requires an agent provider that supports session resumption. The "${options.agent.name}" provider does not. Use an agent provider that supports resume, or set maxRetries to 0.`
    );
  }
  return outputMaxRetries;
};
var buildAgentPrompt = (input) => Effect_exports.gen(function* () {
  if (input.isInlinePrompt) {
    yield* validateNoArgsWithInlinePrompt(input.userArgs);
    return input.rawPrompt;
  }
  yield* validateNoBuiltInArgOverride(input.userArgs);
  const effectiveArgs = {
    SOURCE_BRANCH: input.sourceBranch,
    TARGET_BRANCH: input.targetBranch,
    ...input.userArgs
  };
  const builtInArgKeysSet = new Set(BUILT_IN_PROMPT_ARG_KEYS);
  return yield* substitutePromptArgs(
    input.rawPrompt,
    effectiveArgs,
    builtInArgKeysSet
  );
});
var reportRunEnd = (result) => Effect_exports.gen(function* () {
  const d = yield* Display;
  const completion = buildCompletionMessage(
    result.completionSignal,
    result.iterations.length
  );
  yield* d.status(completion.message, completion.severity);
  for (const line of buildContextWindowLines(result.iterations)) {
    yield* d.text(line);
  }
});
var followUpRun = (options, result, kind) => async (followUpPrompt, followUpOptions) => {
  const lastIteration = result.iterations.at(-1);
  if (lastIteration?.sessionId === void 0 || lastIteration.sessionId === "") {
    throw new Error(`Cannot ${kind}: no sessionId was captured`);
  }
  return run({
    ...options,
    // The follow-up prompt is inline: drop the template's arguments.
    promptArgs: void 0,
    // The follow-up prompt is new: structured output is opt-in per call.
    output: void 0,
    ...followUpOptions,
    prompt: followUpPrompt,
    promptFile: void 0,
    maxIterations: 1,
    resumeSession: lastIteration.sessionId,
    ...kind === "fork" ? { forkSession: true } : {}
  });
};
var resolveRunHostRepoDir = async (options, isResuming) => {
  const hostRepoDir = await runPromise(
    resolveCwd(options.cwd).pipe(Effect_exports.provide(NodeContext_exports.layer))
  );
  if (isResuming && options.resumeSession !== void 0) {
    await assertResumeSessionExists({
      provider: options.agent,
      sandboxTag: options.sandbox.tag,
      hostRepoDir,
      resumeSession: options.resumeSession
    });
  }
  return hostRepoDir;
};
var resolveBranchStrategy = (options) => options.branchStrategy ?? (options.sandbox.tag === "isolated" ? { type: "merge-to-head" } : { type: "head" });
var resolveRunPrompt = async (options) => {
  const resolved = await runPromise(
    resolvePrompt({
      prompt: options.prompt,
      promptFile: options.promptFile
    }).pipe(Effect_exports.provide(NodeContext_exports.layer))
  );
  if (options.output && !resolved.text.includes(`<${options.output.tag}>`)) {
    throw new Error(
      `output tag <${options.output.tag}> not found in the resolved prompt. The caller must instruct the agent to emit the configured tag.`
    );
  }
  return {
    rawPrompt: resolved.text,
    isInlinePrompt: resolved.source === "inline"
  };
};
var resolveRunBranches = async (options, branchStrategy, hostRepoDir) => {
  const branch = branchStrategy.type === "branch" ? branchStrategy.branch : void 0;
  const currentHostBranch = await runPromise(getCurrentBranch(hostRepoDir));
  return {
    currentHostBranch,
    // When in merge-to-head mode, generate a temporary branch name.
    // In head mode, use the host's current branch directly (no worktree).
    resolvedBranch: branchStrategy.type === "head" ? currentHostBranch : branch ?? generateTempBranchName(options.name),
    // When using a temp branch, prefix the log filename with the target branch
    // (the host's current branch) so developers can tell which branch was targeted.
    targetBranch: branchStrategy.type === "merge-to-head" ? currentHostBranch : void 0,
    // In head mode, pass the host branch so SandboxLifecycle skips the merge step.
    // In merge-to-head mode, branch is undefined (triggers merge). In branch mode, it's the explicit branch.
    orchestrateBranch: branchStrategy.type === "head" ? currentHostBranch : branch
  };
};
var resolveRunEnv = async (options, hostRepoDir) => mergeProviderEnv({
  resolvedEnv: await runPromise(
    resolveEnv(hostRepoDir).pipe(Effect_exports.provide(NodeContext_exports.layer))
  ),
  agentProviderEnv: options.agent.env,
  sandboxProviderEnv: options.sandbox.env
});
var resolveRunLogging = (options, hostRepoDir, { resolvedBranch, targetBranch }) => options.logging ?? {
  type: "file",
  path: join(
    hostRepoDir,
    ".sandcastle",
    "logs",
    buildLogFilename(resolvedBranch, targetBranch, options.name)
  )
};
var buildDisplayLayer = ({
  options,
  hostRepoDir,
  branches,
  logging
}) => {
  if (logging.type !== "file") {
    return ClackDisplay.layer;
  }
  printFileDisplayStartup({
    logPath: logging.path,
    agentName: options.name,
    branch: branches.resolvedBranch,
    hostRepoDir
  });
  return Layer_exports.provide(FileDisplay.layer(logging.path), NodeFileSystem_exports.layer);
};
var buildRunLayer = (setup) => {
  const { options, hostRepoDir, branchStrategy, branches, env } = setup;
  const displayLayer = buildDisplayLayer(setup);
  const factoryLayer = Layer_exports.provide(
    WorktreeDockerSandboxFactory.layer,
    Layer_exports.mergeAll(
      Layer_exports.succeed(SandboxConfig, {
        env,
        hostRepoDir,
        copyToWorktree: options.copyToWorktree,
        name: options.name,
        // Create the worktree on the temp branch already shown to the user,
        // rather than letting WorktreeManager generate a second name.
        tempBranch: branchStrategy.type === "merge-to-head" ? branches.resolvedBranch : void 0,
        sandboxProvider: options.sandbox,
        branchStrategy,
        hooks: options.hooks,
        signal: options.signal,
        timeouts: options.timeouts
      }),
      NodeFileSystem_exports.layer,
      displayLayer
    )
  );
  return Layer_exports.mergeAll(
    factoryLayer,
    displayLayer,
    agentStreamEmitterLayer(buildAgentStreamHandler(setup.logging))
  );
};
var runIterations = ({
  options,
  hostRepoDir,
  maxIterations,
  branches,
  rawPrompt,
  isInlinePrompt
}) => Effect_exports.gen(function* () {
  const d = yield* Display;
  yield* d.intro(options.name ?? "sandcastle");
  const rows = buildRunSummaryRows({
    name: options.name,
    agentName: options.agent.name,
    sandboxName: options.sandbox.name,
    maxIterations,
    branch: branches.resolvedBranch
  });
  yield* d.summary("Sandcastle Run", rows);
  const resolvedPrompt = yield* buildAgentPrompt({
    rawPrompt,
    isInlinePrompt,
    userArgs: options.promptArgs ?? {},
    sourceBranch: branches.resolvedBranch,
    targetBranch: branches.currentHostBranch
  });
  const orchestrateResult = yield* orchestrate({
    hostRepoDir,
    iterations: maxIterations,
    hooks: options.hooks,
    prompt: resolvedPrompt,
    branch: branches.orchestrateBranch,
    provider: options.agent,
    completionSignal: options.completionSignal,
    idleTimeoutSeconds: options.idleTimeoutSeconds,
    completionTimeoutSeconds: options.completionTimeoutSeconds,
    name: options.name,
    resumeSession: options.resumeSession,
    forkSession: options.forkSession,
    signal: options.signal,
    skipPromptExpansion: isInlinePrompt,
    timeouts: options.timeouts
  });
  yield* reportRunEnd(orchestrateResult);
  return orchestrateResult;
});
var executeRun = async (setup) => {
  const baseEffect = runIterations(setup);
  const withErrorLog = setup.logging.type === "file" ? baseEffect.pipe(
    Effect_exports.tapError(
      (error) => Effect_exports.gen(function* () {
        const d = yield* Display;
        yield* d.status(formatErrorMessage(error), "error");
      })
    )
  ) : baseEffect;
  const runLayer = buildRunLayer(setup);
  try {
    return await runPromise(withErrorLog.pipe(Effect_exports.provide(runLayer)));
  } catch (error) {
    setup.options.signal?.throwIfAborted();
    throw error;
  }
};
var withStructuredOutput = async (options, baseResult, outputMaxRetries) => {
  const lastIteration = baseResult.iterations.at(-1);
  try {
    const output = await extractStructuredOutput(
      baseResult.stdout,
      options.output,
      {
        commits: baseResult.commits,
        branch: baseResult.branch,
        preservedWorktreePath: baseResult.preservedWorktreePath,
        sessionId: lastIteration?.sessionId,
        sessionFilePath: lastIteration?.sessionFilePath
      }
    );
    return { ...baseResult, output };
  } catch (error) {
    if (error instanceof StructuredOutputError && outputMaxRetries > 0 && error.sessionId !== void 0) {
      const retriesRemainingAfter = outputMaxRetries - 1;
      const retryOutput = {
        ...options.output,
        maxRetries: retriesRemainingAfter
      };
      return run({
        ...options,
        prompt: buildStructuredOutputRetryFeedback(
          error,
          retriesRemainingAfter
        ),
        promptFile: void 0,
        promptArgs: void 0,
        resumeSession: error.sessionId,
        forkSession: false,
        output: retryOutput
      });
    }
    throw error;
  }
};
var finishRun = async ({
  options,
  result,
  logging,
  outputMaxRetries
}) => {
  const baseResult = {
    ...result,
    logFilePath: logging.type === "file" ? logging.path : void 0,
    resume: followUpRun(options, result, "resume"),
    fork: followUpRun(options, result, "fork")
  };
  const { output } = options;
  if (!output) {
    return baseResult;
  }
  return withStructuredOutput(
    { ...options, output },
    baseResult,
    outputMaxRetries
  );
};
async function run(options) {
  options.signal?.throwIfAborted();
  const { maxIterations = DEFAULT_MAX_ITERATIONS } = options;
  const branchStrategy = resolveBranchStrategy(options);
  validateTimeoutOptions(options);
  if (branchStrategy.type === "head") {
    assertHeadStrategyUsable(options);
  }
  const isResuming = validateSessionOptions(options, maxIterations);
  const outputMaxRetries = validateOutputOptions(options, maxIterations);
  const hostRepoDir = await resolveRunHostRepoDir(options, isResuming);
  const { rawPrompt, isInlinePrompt } = await resolveRunPrompt(options);
  const env = await resolveRunEnv(options, hostRepoDir);
  const branches = await resolveRunBranches(
    options,
    branchStrategy,
    hostRepoDir
  );
  const logging = resolveRunLogging(options, hostRepoDir, branches);
  const result = await executeRun({
    options,
    branchStrategy,
    hostRepoDir,
    maxIterations,
    branches,
    logging,
    env,
    rawPrompt,
    isInlinePrompt
  });
  return finishRun({ options, result, logging, outputMaxRetries });
}

// src/raceAbortSignal.ts
var raceAbortSignal = (effect, signal) => {
  if (!signal) {
    return effect;
  }
  return Effect_exports.gen(function* () {
    if (signal.aborted) {
      return yield* Effect_exports.die(signal.reason);
    }
    const abortDeferred = yield* Deferred_exports.make();
    const runFork = Runtime_exports.runFork(yield* Effect_exports.runtime());
    const onAbort = () => {
      runFork(Deferred_exports.die(abortDeferred, signal.reason));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    return yield* Effect_exports.raceFirst(effect, Deferred_exports.await(abortDeferred)).pipe(
      Effect_exports.ensuring(
        Effect_exports.sync(() => {
          signal.removeEventListener("abort", onAbort);
        })
      )
    );
  });
};

// src/interactive.ts
var runPromise2 = unwrapping(Effect_exports.runPromise);
var interactive = async (options) => {
  options.signal?.throwIfAborted();
  const { prompt, promptFile, hooks, agent: provider } = options;
  validateTimeoutOptions(options);
  const resolvedSandbox = options.sandbox ?? noSandbox();
  assertInteractiveSupported(resolvedSandbox);
  const branchStrategy = options.branchStrategy ?? (resolvedSandbox.tag === "isolated" ? { type: "merge-to-head" } : { type: "head" });
  if (branchStrategy.type === "head") {
    assertHeadStrategyUsable({
      sandbox: resolvedSandbox,
      copyToWorktree: options.copyToWorktree
    });
  }
  const buildInteractiveArgs = provider.buildInteractiveArgs?.bind(provider);
  if (!buildInteractiveArgs) {
    throw new Error(
      `Agent provider "${provider.name}" does not support buildInteractiveArgs, required for interactive sessions.`
    );
  }
  const branch = branchStrategy.type === "branch" ? branchStrategy.branch : void 0;
  const isHeadMode = branchStrategy.type === "head";
  const sandboxProvider = resolvedSandbox;
  const inner = Effect_exports.gen(function* () {
    const hostRepoDir = yield* resolveCwd(options.cwd);
    const d = yield* Display;
    const hasPromptSource = prompt !== void 0 || promptFile !== void 0;
    const resolved = hasPromptSource ? yield* resolvePrompt({ prompt, promptFile }) : void 0;
    const rawPrompt = resolved?.text ?? "";
    const isInlinePrompt = resolved?.source === "inline";
    const resolvedEnv = yield* resolveEnv(hostRepoDir);
    const env = mergeProviderEnv({
      resolvedEnv,
      agentProviderEnv: provider.env,
      sandboxProviderEnv: sandboxProvider.env
    });
    const effectiveEnv = { ...env, ...options.env };
    const currentHostBranch = yield* getCurrentBranch(hostRepoDir);
    const resolvedBranch = branchStrategy.type === "head" ? currentHostBranch : branch ?? generateTempBranchName(options.name);
    let substitutedPrompt = rawPrompt;
    if (hasPromptSource && !isInlinePrompt) {
      const userArgs = options.promptArgs ?? {};
      yield* validateNoBuiltInArgOverride(userArgs);
      const missingKeys = findMissingPromptArgKeys(rawPrompt, userArgs);
      const collectedArgs = /* @__PURE__ */ new Map();
      for (const key of missingKeys) {
        const value = yield* Effect_exports.promise(
          async () => clack.text({
            message: `Enter value for {{${key}}}`,
            validate: (v) => {
              if (v === void 0 || v === "") {
                return `A value is required for {{${key}}}`;
              }
            }
          })
        );
        if (clack.isCancel(value)) {
          clack.cancel("Prompt arg collection cancelled.");
          return yield* Effect_exports.fail(
            new Error("User cancelled prompt arg collection")
          );
        }
        collectedArgs.set(key, value);
      }
      const mergedUserArgs = {
        ...userArgs,
        ...Object.fromEntries(collectedArgs)
      };
      const effectiveArgs = {
        SOURCE_BRANCH: resolvedBranch,
        TARGET_BRANCH: currentHostBranch,
        ...mergedUserArgs
      };
      const builtInArgKeysSet = new Set(BUILT_IN_PROMPT_ARG_KEYS);
      substitutedPrompt = yield* substitutePromptArgs(
        rawPrompt,
        effectiveArgs,
        builtInArgKeysSet
      );
    } else if (isInlinePrompt) {
      const userArgs = options.promptArgs ?? {};
      yield* validateNoArgsWithInlinePrompt(userArgs);
    }
    const lifecycleBranch = isHeadMode ? currentHostBranch : branch;
    yield* d.intro(options.name ?? "sandcastle interactive");
    yield* d.summary("Interactive Session", {
      Agent: options.name ?? provider.name,
      Sandbox: sandboxProvider.name,
      Branch: resolvedBranch
    });
    let worktreeInfo;
    if (!isHeadMode) {
      const timeoutMs = options.timeouts?.worktreeCreationMs;
      worktreeInfo = yield* d.taskLog(
        "Creating worktree",
        () => pruneStale(hostRepoDir, { timeoutMs }).pipe(
          Effect_exports.catchAll(() => Effect_exports.void),
          Effect_exports.andThen(
            branch !== void 0 && branch !== "" ? create(hostRepoDir, { branch, timeoutMs }) : create(hostRepoDir, {
              name: options.name,
              tempBranch: resolvedBranch,
              timeoutMs
            })
          )
        )
      );
    }
    const releaseWorktree = Effect_exports.suspend(
      () => worktreeInfo ? release(worktreeInfo.path) : Effect_exports.void
    );
    const hostWorkPath = worktreeInfo?.path ?? hostRepoDir;
    const copyPaths = options.copyToWorktree;
    const onWorktreeReady = hooks?.host?.onWorktreeReady ?? [];
    const mountsToClean = [];
    const handle = yield* Effect_exports.gen(function* () {
      if (!isHeadMode) {
        if ((sandboxProvider.tag === "bind-mount" || sandboxProvider.tag === "none") && copyPaths && copyPaths.length > 0) {
          yield* d.taskLog(
            "Copying files to worktree",
            () => copyToWorktree(
              copyPaths,
              hostRepoDir,
              hostWorkPath,
              options.timeouts?.copyToWorktreeMs
            )
          );
        }
        if (onWorktreeReady.length > 0) {
          yield* runHostHooks(onWorktreeReady, hostWorkPath);
        }
      } else if (onWorktreeReady.length > 0) {
        yield* runHostHooks(onWorktreeReady, hostRepoDir);
      }
      if (sandboxProvider.tag === "none") {
        return yield* Effect_exports.promise(
          async () => sandboxProvider.create({
            worktreePath: hostWorkPath,
            env: effectiveEnv
          })
        );
      } else if (sandboxProvider.tag === "isolated") {
        const startResult2 = yield* d.taskLog(
          "Starting sandbox",
          () => startSandbox({
            provider: sandboxProvider,
            hostRepoDir: hostWorkPath,
            env: effectiveEnv,
            copyPaths: options.copyToWorktree,
            copySourceDir: hostRepoDir
          })
        );
        return startResult2.handle;
      }
      const rawGitMounts = yield* isHeadMode ? resolveGitMounts(join(hostRepoDir, ".git")) : resolveNewWorktreeGitMounts(hostRepoDir);
      const gitMounts = yield* patchGitMountsForWindows(
        rawGitMounts,
        hostWorkPath,
        SANDBOX_REPO_DIR
      );
      mountsToClean.push(...gitMounts);
      const startResult = yield* d.taskLog(
        "Starting sandbox",
        () => startSandbox({
          provider: sandboxProvider,
          hostRepoDir,
          env: effectiveEnv,
          worktreeOrRepoPath: hostWorkPath,
          gitMounts,
          repoDir: SANDBOX_REPO_DIR
        })
      );
      return startResult.handle;
    }).pipe(
      Effect_exports.tapError(
        () => worktreeInfo ? remove(worktreeInfo.path).pipe(
          Effect_exports.catchAll(() => Effect_exports.void)
        ) : Effect_exports.void
      ),
      Effect_exports.onError(
        () => removeMountTempDirs(mountsToClean).pipe(
          Effect_exports.andThen(releaseWorktree)
        )
      )
    );
    return yield* Effect_exports.gen(function* () {
      if (!handle.interactiveExec) {
        throw new Error(
          `Sandbox provider does not support interactiveExec. The provider must implement the optional interactiveExec method to use interactive().`
        );
      }
      const interactiveExecFn = handle.interactiveExec.bind(handle);
      const sandbox = makeSandboxFromHandle(handle);
      const { worktreePath } = handle;
      const applyToHost = sandboxProvider.tag === "isolated" && worktreeInfo ? () => syncOut(hostWorkPath, handle) : () => Effect_exports.void;
      const lifecycleEffect = withSandboxLifecycle(
        {
          hostRepoDir,
          sandboxRepoDir: worktreePath,
          hooks,
          branch: lifecycleBranch,
          hostWorktreePath: isHeadMode ? hostRepoDir : worktreeInfo?.path,
          applyToHost,
          timeouts: options.timeouts
        },
        sandbox,
        (ctx) => Effect_exports.gen(function* () {
          const fullPrompt = !hasPromptSource || isInlinePrompt ? substitutedPrompt : yield* preprocessPrompt(
            substitutedPrompt,
            ctx,
            options.timeouts?.promptExpansionMs
          );
          const interactiveArgs = buildInteractiveArgs({
            prompt: fullPrompt,
            dangerouslySkipPermissions: sandboxProvider.tag !== "none"
          });
          const result2 = yield* raceAbortSignal(
            Effect_exports.promise(
              async () => interactiveExecFn(interactiveArgs, {
                stdin: process.stdin,
                stdout: process.stdout,
                stderr: process.stderr,
                cwd: worktreePath
              })
            ),
            options.signal
          );
          return result2.exitCode;
        })
      );
      const lifecycleResult = yield* lifecycleEffect;
      const exitCode = lifecycleResult.result;
      let preservedWorktreePath;
      if (worktreeInfo) {
        const changes = yield* checkWorktreeChanges(
          worktreeInfo.path
        );
        if (changes !== "clean") {
          preservedWorktreePath = worktreeInfo.path;
        }
      }
      if (worktreeInfo && preservedWorktreePath === void 0) {
        yield* remove(worktreeInfo.path).pipe(
          Effect_exports.catchAll(() => Effect_exports.void)
        );
      }
      yield* d.summary("Session Complete", {
        Commits: String(lifecycleResult.commits.length),
        Branch: lifecycleResult.branch,
        "Exit code": String(exitCode),
        ...preservedWorktreePath === void 0 ? {} : { "Preserved worktree": preservedWorktreePath }
      });
      return {
        commits: lifecycleResult.commits,
        branch: lifecycleResult.branch,
        preservedWorktreePath,
        exitCode
      };
    }).pipe(
      // On error, always clean up worktree (on success, handled above with preserve check)
      Effect_exports.tapError(
        () => worktreeInfo ? remove(worktreeInfo.path).pipe(
          Effect_exports.catchAll(() => Effect_exports.void)
        ) : Effect_exports.void
      ),
      // Always close sandbox handle
      Effect_exports.ensuring(
        Effect_exports.promise(async () => handle.close().catch(() => {
        })).pipe(
          Effect_exports.andThen(removeMountTempDirs(mountsToClean)),
          // Removed or kept, the worktree is free for another run now.
          Effect_exports.andThen(releaseWorktree)
        )
      )
    );
  });
  let result;
  try {
    result = await runPromise2(
      inner.pipe(
        Effect_exports.provide(
          Layer_exports.mergeAll(
            ClackDisplay.layer,
            NodeContext_exports.layer,
            NodeFileSystem_exports.layer
          )
        )
      )
    );
  } catch (error) {
    options.signal?.throwIfAborted();
    throw error;
  }
  return result;
};

// src/resolveSandboxPrompt.ts
var resolveSandboxPrompt = (options) => Effect_exports.gen(function* () {
  const resolved = yield* resolvePrompt({
    prompt: options.prompt,
    promptFile: options.promptFile
  });
  const isInline = resolved.source === "inline";
  const userArgs = options.promptArgs ?? {};
  const currentHostBranch = yield* getCurrentBranch(options.hostRepoDir);
  if (isInline) {
    yield* validateNoArgsWithInlinePrompt(userArgs);
    return { text: resolved.text, isInline };
  }
  yield* validateNoBuiltInArgOverride(userArgs);
  const text2 = yield* substitutePromptArgs(
    resolved.text,
    {
      SOURCE_BRANCH: options.branch,
      TARGET_BRANCH: currentHostBranch,
      ...userArgs
    },
    new Set(BUILT_IN_PROMPT_ARG_KEYS)
  );
  return { text: text2, isInline };
});

// src/createSandbox.ts
var runPromise3 = unwrapping(Effect_exports.runPromise);
var refreshHeadBranch = async (ctx) => ctx.branchStrategy?.type === "head" ? {
  ...ctx,
  branch: await runPromise3(
    getCurrentBranch(ctx.hostRepoDir)
  )
} : ctx;
var withAgentEnv = (agent, sandboxProviderEnv) => {
  const entries = Object.entries(agent.env);
  if (entries.length === 0) {
    return agent;
  }
  mergeProviderEnv({
    resolvedEnv: {},
    agentProviderEnv: agent.env,
    sandboxProviderEnv
  });
  const invalid = entries.map(([key]) => key).filter((key) => !/^[A-Za-z_][A-Za-z0-9_]*$/u.test(key));
  if (invalid.length > 0) {
    throw new Error(
      `Invalid agent provider env key(s): ${invalid.join(", ")}. Keys must match [A-Za-z_][A-Za-z0-9_]*.`
    );
  }
  const exports$1 = entries.map(([key, value]) => `export ${key}=${shellEscape(value)}; `).join("");
  return {
    ...agent,
    buildPrintCommand: (options) => {
      const printCommand = agent.buildPrintCommand(options);
      return { ...printCommand, command: exports$1 + printCommand.command };
    }
  };
};
var assertRunOptionsValid = async (runOptions, provider, ctx) => {
  validateTimeoutOptions(runOptions);
  const isResuming = runOptions.resumeSession !== void 0 && runOptions.resumeSession !== "";
  if (isResuming && (runOptions.maxIterations ?? 1) > 1) {
    throw new Error(
      "resumeSession cannot be combined with maxIterations > 1. Resume applies to iteration 1 only; multi-iteration resume semantics are not supported."
    );
  }
  if (runOptions.forkSession === true && !isResuming) {
    throw new Error(
      "forkSession requires resumeSession. Use sandboxRunResult.fork(prompt) to fork the most recent captured session."
    );
  }
  if (runOptions.forkSession === true) {
    assertForkSupported(provider);
  }
  if (isResuming) {
    await assertResumeSessionExists({
      provider,
      sandboxTag: ctx.providerTag,
      hostRepoDir: ctx.hostRepoDir,
      resumeSession: runOptions.resumeSession
    });
  }
};
var resolveRunLogging2 = (runOptions, hostRepoDir, branch) => runOptions.logging ?? {
  type: "file",
  path: join(
    hostRepoDir,
    ".sandcastle",
    "logs",
    buildLogFilename(branch, void 0, runOptions.name)
  )
};
var buildRunDisplayLayer = (logging, banner) => {
  if (logging.type !== "file") {
    return ClackDisplay.layer;
  }
  printFileDisplayStartup({ logPath: logging.path, ...banner });
  return Layer_exports.provide(FileDisplay.layer(logging.path), NodeFileSystem_exports.layer);
};
var withResumeAndFork = (baseResult, provider, rerun) => {
  const lastIteration = baseResult.iterations.at(-1);
  if (!provider.sessionStorage || lastIteration?.sessionId === void 0 || lastIteration.sessionId === "") {
    return baseResult;
  }
  const capturedSessionId = lastIteration.sessionId;
  return {
    ...baseResult,
    resume: async (nextPrompt, resumeOptions) => rerun({
      // The follow-up prompt is inline: drop the template's arguments.
      promptArgs: void 0,
      ...resumeOptions,
      prompt: nextPrompt,
      promptFile: void 0,
      maxIterations: 1,
      resumeSession: capturedSessionId
    }),
    fork: async (nextPrompt, forkOptions) => rerun({
      // The follow-up prompt is inline: drop the template's arguments.
      promptArgs: void 0,
      ...forkOptions,
      prompt: nextPrompt,
      promptFile: void 0,
      maxIterations: 1,
      resumeSession: capturedSessionId,
      forkSession: true
    })
  };
};
var resolveRunPrompt2 = (ctx, runOptions) => {
  const displayRef = Ref_exports.unsafeMake([]);
  const silentDisplayLayer = SilentDisplay.layer(displayRef);
  return runPromise3(
    resolveSandboxPrompt({
      prompt: runOptions.prompt,
      promptFile: runOptions.promptFile,
      promptArgs: runOptions.promptArgs,
      branch: ctx.branch,
      hostRepoDir: ctx.hostRepoDir
    }).pipe(
      Effect_exports.provide(Layer_exports.mergeAll(NodeContext_exports.layer, silentDisplayLayer))
    )
  );
};
var buildRunLayer2 = (ctx, runOptions, resolvedLogging) => {
  const runDisplayLayer = buildRunDisplayLayer(resolvedLogging, {
    agentName: runOptions.name,
    branch: ctx.branch
  });
  const reuseFactoryLayer = reuseSandboxFactoryLayer(
    {
      hostWorktreePath: ctx.worktreePath,
      sandboxRepoPath: ctx.sandboxRepoDir,
      applyToHost: ctx.applyToHost,
      bindMountHandle: ctx.bindMountHandle
    },
    ctx.sandbox
  );
  const streamEmitterLayer = agentStreamEmitterLayer(
    buildAgentStreamHandler(resolvedLogging)
  );
  return Layer_exports.mergeAll(reuseFactoryLayer, runDisplayLayer, streamEmitterLayer);
};
var orchestrateOnSandbox = (ctx, runOptions, {
  provider,
  resolvedPrompt
}) => Effect_exports.gen(function* () {
  const mergeToHead = ctx.branchStrategy?.type === "merge-to-head";
  const display = yield* Display;
  yield* display.intro(runOptions.name ?? "sandcastle");
  const orchestrateResult = yield* orchestrate({
    hostRepoDir: ctx.hostRepoDir,
    iterations: runOptions.maxIterations ?? 1,
    prompt: resolvedPrompt.text,
    branch: mergeToHead ? void 0 : ctx.branch,
    provider,
    completionSignal: runOptions.completionSignal,
    idleTimeoutSeconds: runOptions.idleTimeoutSeconds,
    completionTimeoutSeconds: runOptions.completionTimeoutSeconds,
    name: runOptions.name,
    resumeSession: runOptions.resumeSession,
    forkSession: runOptions.forkSession,
    signal: runOptions.signal,
    skipPromptExpansion: resolvedPrompt.isInline,
    timeouts: ctx.timeouts,
    keepSourceBranch: mergeToHead
  });
  const completion = buildCompletionMessage(
    orchestrateResult.completionSignal,
    orchestrateResult.iterations.length
  );
  yield* display.status(completion.message, completion.severity);
  for (const line of buildContextWindowLines(orchestrateResult.iterations)) {
    yield* display.text(line);
  }
  return orchestrateResult;
});
var runOnSandbox = async (handleCtx, runOptions, rerun) => {
  runOptions.signal?.throwIfAborted();
  const provider = withAgentEnv(runOptions.agent, handleCtx.sandboxProviderEnv);
  await assertRunOptionsValid(runOptions, provider, handleCtx);
  const ctx = await refreshHeadBranch(handleCtx);
  const resolvedPrompt = await resolveRunPrompt2(ctx, runOptions);
  const resolvedLogging = resolveRunLogging2(
    runOptions,
    ctx.hostRepoDir,
    ctx.branch
  );
  const runLayer = buildRunLayer2(ctx, runOptions, resolvedLogging);
  let result;
  try {
    result = await runPromise3(
      orchestrateOnSandbox(ctx, runOptions, { provider, resolvedPrompt }).pipe(
        Effect_exports.provide(runLayer)
      )
    );
  } catch (error) {
    runOptions.signal?.throwIfAborted();
    throw error;
  }
  return withResumeAndFork(
    {
      iterations: result.iterations,
      completionSignal: result.completionSignal,
      stdout: result.stdout,
      commits: result.commits,
      logFilePath: resolvedLogging.type === "file" ? resolvedLogging.path : void 0
    },
    provider,
    async (overrides) => rerun({ ...runOptions, ...overrides })
  );
};
var buildSandboxHandle = (ctx, close) => {
  const {
    branch,
    worktreePath,
    hostRepoDir,
    sandboxRepoDir,
    sandbox,
    providerHandle,
    applyToHost,
    timeouts,
    branchStrategy
  } = ctx;
  const mergeToHead = branchStrategy?.type === "merge-to-head";
  const sandboxHandle = {
    branch,
    worktreePath,
    sandboxId: providerHandle !== void 0 && "sandboxId" in providerHandle ? providerHandle.sandboxId : void 0,
    run: async (runOptions) => runOnSandbox(
      ctx,
      runOptions,
      async (options) => sandboxHandle.run(options)
    ),
    interactive: async (interactiveOptions) => {
      interactiveOptions.signal?.throwIfAborted();
      assertInteractiveSupported(ctx.sandboxProvider);
      const { agent: provider, prompt, promptFile } = interactiveOptions;
      const buildInteractiveArgs = provider.buildInteractiveArgs?.bind(provider);
      if (!buildInteractiveArgs) {
        throw new Error(
          `Agent provider "${provider.name}" does not support buildInteractiveArgs, required for interactive sessions.`
        );
      }
      if (!providerHandle?.interactiveExec) {
        throw new Error(
          `Sandbox provider does not support interactiveExec. The provider must implement the optional interactiveExec method to use interactive().`
        );
      }
      const interactiveExecFn = providerHandle.interactiveExec.bind(providerHandle);
      const { branch: sessionBranch } = await refreshHeadBranch(ctx);
      let lifecycleResult;
      try {
        lifecycleResult = await runPromise3(
          Effect_exports.gen(function* () {
            const resolvedPrompt = yield* resolveSandboxPrompt({
              prompt,
              promptFile,
              promptArgs: interactiveOptions.promptArgs,
              branch: sessionBranch,
              hostRepoDir
            });
            return yield* withSandboxLifecycle(
              {
                hostRepoDir,
                sandboxRepoDir,
                branch: mergeToHead ? void 0 : sessionBranch,
                hostWorktreePath: worktreePath,
                applyToHost,
                timeouts,
                keepSourceBranch: mergeToHead
              },
              sandbox,
              (sandboxCtx) => Effect_exports.gen(function* () {
                const fullPrompt = resolvedPrompt.isInline ? resolvedPrompt.text : yield* preprocessPrompt(
                  resolvedPrompt.text,
                  sandboxCtx,
                  timeouts?.promptExpansionMs
                );
                const interactiveArgs = buildInteractiveArgs({
                  prompt: fullPrompt,
                  dangerouslySkipPermissions: true
                });
                const execPromise = interactiveExecFn(interactiveArgs, {
                  stdin: process.stdin,
                  stdout: process.stdout,
                  stderr: process.stderr,
                  cwd: sandboxRepoDir
                });
                const result = yield* raceAbortSignal(
                  Effect_exports.promise(() => execPromise),
                  interactiveOptions.signal
                );
                return result.exitCode;
              })
            );
          }).pipe(
            Effect_exports.provide(
              Layer_exports.mergeAll(ClackDisplay.layer, NodeContext_exports.layer)
            )
          )
        );
      } catch (error) {
        interactiveOptions.signal?.throwIfAborted();
        throw error;
      }
      return {
        commits: lifecycleResult.commits,
        exitCode: lifecycleResult.result
      };
    },
    exec: async (command, options) => {
      options?.signal?.throwIfAborted();
      const mergedOptions = { cwd: sandboxRepoDir, ...options };
      if (providerHandle) {
        return providerHandle.exec(command, mergedOptions);
      }
      return runPromise3(sandbox.exec(command, mergedOptions));
    },
    close: async () => close(),
    [Symbol.asyncDispose]: async () => {
      await sandboxHandle.close();
    }
  };
  return sandboxHandle;
};
var resolveSandboxGitMounts = ({
  hostRepoDir,
  worktreePath,
  branchStrategy
}) => branchStrategy?.type === "head" ? resolveGitMounts(join(worktreePath, ".git")).pipe(
  Effect_exports.mapError(
    (e) => new WorktreeError({
      message: `Failed to resolve git mounts: ${String(e)}`
    })
  )
) : resolveNewWorktreeGitMounts(hostRepoDir).pipe(
  Effect_exports.catchAll(() => Effect_exports.succeed([]))
);
var startBindMountWithGitMounts = (provider, options) => {
  const { hostRepoDir, worktreePath, env, mountsToClean } = options;
  return resolveSandboxGitMounts(options).pipe(
    Effect_exports.provide(NodeFileSystem_exports.layer),
    // Patch git mounts for Windows worktree compatibility (ADR-0006)
    Effect_exports.flatMap(
      (gitMounts) => patchGitMountsForWindows(gitMounts, worktreePath, SANDBOX_REPO_DIR)
    ),
    Effect_exports.tap((gitMounts) => {
      mountsToClean.push(...gitMounts);
    }),
    Effect_exports.flatMap(
      (gitMounts) => startSandbox({
        provider,
        hostRepoDir,
        env,
        worktreeOrRepoPath: worktreePath,
        gitMounts,
        repoDir: SANDBOX_REPO_DIR
      })
    )
  );
};
var startProviderSandbox = (options) => {
  const { provider, hostRepoDir, worktreePath, env } = options;
  if (provider.tag === "isolated") {
    return startSandbox({
      provider,
      hostRepoDir: worktreePath,
      env,
      copyPaths: options.copyToWorktree,
      copySourceDir: hostRepoDir
    });
  }
  if (provider.tag === "none") {
    return startSandbox({
      provider,
      hostRepoDir,
      env,
      worktreeOrRepoPath: worktreePath
    });
  }
  return startBindMountWithGitMounts(provider, options);
};
var copyIntoWorktree = (options, hostRepoDir, worktreePath) => options.copyToWorktree && options.copyToWorktree.length > 0 && options.sandbox.tag !== "isolated" ? copyToWorktree(
  options.copyToWorktree,
  hostRepoDir,
  worktreePath,
  options.timeouts?.copyToWorktreeMs
) : Effect_exports.void;
var providerHandleFields = (provider, providerHandle, worktreePath) => ({
  providerHandle,
  // Pre-narrow the bind-mount handle for the orchestrator's session-capture
  // path. Gating on the provider tag avoids handing a NoSandbox/Isolated
  // handle (which lack copyFileIn/copyFileOut) to AgentSessionStorage and
  // turning a missing-feature into a runtime SessionCaptureError.
  bindMountHandle: provider.tag === "bind-mount" ? providerHandle : void 0,
  providerTag: provider.tag,
  sandboxProvider: provider,
  sandboxProviderEnv: provider.env,
  // Syncs an isolated sandbox's changes back to the host worktree.
  applyToHost: provider.tag === "isolated" && providerHandle ? () => syncOut(worktreePath, providerHandle) : () => Effect_exports.void
});
var startSandboxOnWorktree = ({
  options,
  hostRepoDir,
  worktreePath,
  mountsToClean
}) => Effect_exports.gen(function* () {
  if (options._test?.buildSandbox) {
    return {
      sandbox: options._test.buildSandbox(worktreePath),
      sandboxRepoDir: worktreePath,
      providerHandle: options._test.bindMountHandle
    };
  }
  const resolvedEnv = yield* resolveEnv(hostRepoDir);
  const env = mergeProviderEnv({
    resolvedEnv,
    agentProviderEnv: {},
    sandboxProviderEnv: options.sandbox.env
  });
  const startResult = yield* startProviderSandbox({
    provider: options.sandbox,
    hostRepoDir,
    worktreePath,
    env,
    copyToWorktree: options.copyToWorktree,
    branchStrategy: options.branchStrategy,
    mountsToClean
  });
  return {
    providerHandle: startResult.handle,
    sandbox: startResult.sandbox,
    sandboxRepoDir: startResult.worktreePath
  };
});
var runOnSandboxReadyHooks = ({
  sandbox,
  sandboxRepoDir,
  worktreePath,
  hooks
}) => {
  const sandboxOnReady = hooks?.sandbox?.onSandboxReady ?? [];
  const hostOnReady = hooks?.host?.onSandboxReady ?? [];
  if (sandboxOnReady.length === 0 && hostOnReady.length === 0) {
    return Effect_exports.void;
  }
  return Effect_exports.gen(function* () {
    yield* sandbox.exec(
      `git config --global --add safe.directory "${sandboxRepoDir}"`
    );
    const sandboxEffects = sandboxOnReady.map(
      (hook) => execOk(sandbox, hook.command, {
        cwd: sandboxRepoDir,
        sudo: hook.sudo
      })
    );
    const allEffects = [
      ...sandboxEffects,
      ...hostOnReady.length > 0 ? [runHostHooks(hostOnReady, worktreePath)] : []
    ];
    yield* Effect_exports.all(allEffects, { concurrency: "unbounded" });
  });
};
var tearDownStartedSandbox = (providerHandle, mountsToClean) => (providerHandle ? Effect_exports.promise(() => providerHandle.close().catch(() => void 0)) : Effect_exports.void).pipe(Effect_exports.andThen(removeMountTempDirs(mountsToClean)));
var closeContainerOnly = (providerHandle, mountsToClean) => {
  let closed = false;
  return async () => {
    if (closed) {
      return { preservedWorktreePath: void 0 };
    }
    closed = true;
    if (providerHandle) {
      await providerHandle.close();
    }
    await runPromise3(removeMountTempDirs(mountsToClean));
    return { preservedWorktreePath: void 0 };
  };
};
var startSandboxWithReadyHooks = (options, mountsToClean) => Effect_exports.gen(function* () {
  const { hostRepoDir, worktreePath } = options;
  const started = yield* startSandboxOnWorktree({
    options,
    hostRepoDir,
    worktreePath,
    mountsToClean
  }).pipe(
    Effect_exports.onError(() => removeMountTempDirs(mountsToClean)),
    Effect_exports.provide(NodeContext_exports.layer)
  );
  yield* runOnSandboxReadyHooks({
    sandbox: started.sandbox,
    sandboxRepoDir: started.sandboxRepoDir,
    worktreePath,
    hooks: options.hooks
  }).pipe(
    Effect_exports.onError(
      () => tearDownStartedSandbox(started.providerHandle, mountsToClean)
    )
  );
  return started;
});
var createSandboxFromWorktree = async (options) => {
  const { branch, worktreePath, hostRepoDir } = options;
  validateTimeoutOptions(options);
  await runPromise3(copyIntoWorktree(options, hostRepoDir, worktreePath));
  const mountsToClean = [];
  const { providerHandle, sandbox, sandboxRepoDir } = await runPromise3(
    startSandboxWithReadyHooks(options, mountsToClean)
  );
  return buildSandboxHandle(
    {
      branch,
      worktreePath,
      hostRepoDir,
      sandboxRepoDir,
      sandbox,
      ...providerHandleFields(options.sandbox, providerHandle, worktreePath),
      timeouts: options.timeouts,
      branchStrategy: options.branchStrategy
    },
    closeContainerOnly(providerHandle, mountsToClean)
  );
};
var prepareSandboxOnWorktree = (options, target) => Effect_exports.gen(function* () {
  const { hostRepoDir, worktreePath, mountsToClean } = target;
  yield* copyIntoWorktree(options, hostRepoDir, worktreePath);
  const onWorktreeReady = options.hooks?.host?.onWorktreeReady;
  if (onWorktreeReady !== void 0 && onWorktreeReady.length > 0) {
    yield* runHostHooks(onWorktreeReady, worktreePath);
  }
  const { providerHandle, sandbox, sandboxRepoDir } = yield* startSandboxOnWorktree({
    options,
    hostRepoDir,
    worktreePath,
    mountsToClean
  });
  yield* runOnSandboxReadyHooks({
    sandbox,
    sandboxRepoDir,
    worktreePath,
    hooks: options.hooks
  }).pipe(
    Effect_exports.onError(
      () => tearDownStartedSandbox(providerHandle, mountsToClean)
    )
  );
  return { providerHandle, sandbox, sandboxRepoDir };
});
var setUpWorktreeSandbox = (options, mountsToClean) => Effect_exports.gen(function* () {
  const hostRepoDir = yield* resolveCwd(options.cwd);
  const timeoutMs = options.timeouts?.worktreeCreationMs;
  yield* pruneStale(hostRepoDir, { timeoutMs }).pipe(
    Effect_exports.catchAll(() => Effect_exports.void)
  );
  const { path: worktreePath } = yield* create(hostRepoDir, {
    branch: options.branch,
    baseBranch: options.baseBranch,
    timeoutMs
  });
  const prepared = yield* checkOutSubmodulesFor(options.sandbox, {
    hostRepoDir,
    worktreePath,
    timeoutMs: timeoutMs ?? DEFAULT_WORKTREE_CREATION_MS
  }).pipe(
    Effect_exports.andThen(
      prepareSandboxOnWorktree(options, {
        hostRepoDir,
        worktreePath,
        mountsToClean
      })
    ),
    Effect_exports.onError(
      () => (
        // The worktree may be a reused one with work in it: only a clean one goes.
        checkWorktreeChanges(worktreePath).pipe(
          Effect_exports.flatMap(
            (changes) => changes === "clean" ? remove(worktreePath) : Effect_exports.void
          ),
          Effect_exports.catchAll(() => Effect_exports.void),
          Effect_exports.andThen(removeMountTempDirs(mountsToClean)),
          Effect_exports.ensuring(release(worktreePath))
        )
      )
    )
  );
  return { hostRepoDir, worktreePath, ...prepared };
});
var printWorktreePreserved = (worktreePath) => {
  console.error(`
Worktree preserved at ${worktreePath}`);
  console.error(`  To review: cd ${worktreePath}`);
  console.error(`  To clean up: git worktree remove --force ${worktreePath}`);
};
var runWithHostFiles = async (effect) => effect.pipe(Effect_exports.provide(NodeFileSystem_exports.layer), runPromise3);
var closeSandboxAndWorktree = (target) => Effect_exports.gen(function* () {
  const { providerHandle, mountsToClean, worktreePath } = target;
  if (providerHandle) {
    yield* Effect_exports.promise(() => providerHandle.close());
  }
  yield* removeMountTempDirs(mountsToClean);
  const changes = yield* checkWorktreeChanges(worktreePath);
  if (changes !== "clean") {
    return { preservedWorktreePath: worktreePath };
  }
  yield* remove(worktreePath).pipe(
    Effect_exports.catchAll(() => Effect_exports.void)
  );
  return { preservedWorktreePath: void 0 };
}).pipe(
  // Removed or kept, the worktree is free for another run now.
  Effect_exports.ensuring(release(target.worktreePath))
);
var createHeadSandbox = async (options) => {
  const { branchStrategy, sandbox, hooks, timeouts } = options;
  validateTimeoutOptions(options);
  assertHeadStrategyUsable(options);
  if (options.branch !== void 0 || options.baseBranch !== void 0) {
    throw new Error(
      "branch and baseBranch are not supported with head branch strategy. In head mode the commits land on the branch cwd has checked out."
    );
  }
  const { hostRepoDir, branch } = await runPromise3(
    Effect_exports.gen(function* () {
      const dir = yield* resolveCwd(options.cwd);
      const currentBranch = yield* getCurrentBranch(dir);
      yield* runHostHooks(hooks?.host?.onWorktreeReady ?? [], dir);
      return { hostRepoDir: dir, branch: currentBranch };
    }).pipe(Effect_exports.provide(NodeContext_exports.layer))
  );
  return createSandboxFromWorktree({
    branch,
    worktreePath: hostRepoDir,
    hostRepoDir,
    sandbox,
    hooks,
    timeouts,
    branchStrategy
  });
};
var createWorktreeSandbox = async (options) => {
  const { branch } = options;
  validateTimeoutOptions(options);
  const mountsToClean = [];
  const { hostRepoDir, worktreePath, providerHandle, sandbox, sandboxRepoDir } = await runPromise3(
    setUpWorktreeSandbox(options, mountsToClean).pipe(
      Effect_exports.provide(NodeContext_exports.layer)
    )
  );
  const unregisterShutdown = registerShutdown(() => {
    printWorktreePreserved(worktreePath);
  });
  let closed = false;
  const doClose = async () => {
    if (closed) {
      return { preservedWorktreePath: void 0 };
    }
    closed = true;
    const target = { providerHandle, mountsToClean, worktreePath };
    return closeSandboxAndWorktree(target).pipe(runWithHostFiles);
  };
  return buildSandboxHandle(
    {
      branch,
      worktreePath,
      hostRepoDir,
      sandboxRepoDir,
      sandbox,
      // applyToHost is built once, reused across runs.
      ...providerHandleFields(options.sandbox, providerHandle, worktreePath),
      timeouts: options.timeouts
    },
    async () => {
      unregisterShutdown();
      return doClose();
    }
  );
};
var isHeadOptions = (options) => options.branchStrategy?.type === "head";
var createSandbox = async (options) => isHeadOptions(options) ? createHeadSandbox(options) : createWorktreeSandbox(options);
var runPromise4 = unwrapping(Effect_exports.runPromise);
var substituteInteractivePromptArgs = (resolved, args) => Effect_exports.gen(function* () {
  const rawPrompt = resolved?.text ?? "";
  if (resolved?.source === "inline") {
    yield* validateNoArgsWithInlinePrompt(args.promptArgs ?? {});
    return rawPrompt;
  }
  if (resolved === void 0) {
    return rawPrompt;
  }
  const userArgs = args.promptArgs ?? {};
  yield* validateNoBuiltInArgOverride(userArgs);
  const currentHostBranch = yield* getCurrentBranch(
    args.hostRepoDir
  );
  return yield* substitutePromptArgs(
    rawPrompt,
    {
      SOURCE_BRANCH: args.sourceBranch,
      TARGET_BRANCH: currentHostBranch,
      ...userArgs
    },
    new Set(BUILT_IN_PROMPT_ARG_KEYS)
  );
});
var resolveWorktreeEnv = (hostRepoDir, sources) => resolveEnv(hostRepoDir).pipe(
  Effect_exports.map((resolvedEnv) => ({
    ...mergeProviderEnv({
      resolvedEnv,
      agentProviderEnv: sources.agentProviderEnv,
      sandboxProviderEnv: sources.sandboxProviderEnv
    }),
    ...sources.overrides
  }))
);
var resolveWorktreeGitMounts = (hostRepoDir, worktreePath) => resolveNewWorktreeGitMounts(hostRepoDir).pipe(
  Effect_exports.flatMap(
    (rawGitMounts) => patchGitMountsForWindows(rawGitMounts, worktreePath, SANDBOX_REPO_DIR)
  )
);
var startWorktreeRunSandbox = (sandboxProvider, target) => Effect_exports.gen(function* () {
  const { hostRepoDir, worktreePath, env } = target;
  const noMounts = [];
  if (sandboxProvider.tag === "isolated") {
    const startResult2 = yield* startIsolatedSandbox({
      provider: sandboxProvider,
      hostRepoDir: worktreePath,
      env,
      copyPaths: target.copyPaths,
      copySourceDir: hostRepoDir
    });
    const hostLink2 = {
      applyToHost: () => syncOut(worktreePath, startResult2.handle)
    };
    return { ...toStarted(startResult2), gitMounts: noMounts, hostLink: hostLink2 };
  }
  if (sandboxProvider.tag === "none") {
    const startResult2 = yield* startSandbox({
      provider: sandboxProvider,
      hostRepoDir,
      env,
      worktreeOrRepoPath: worktreePath
    });
    const hostLink2 = {};
    return { ...toStarted(startResult2), gitMounts: noMounts, hostLink: hostLink2 };
  }
  const gitMounts = yield* resolveWorktreeGitMounts(
    hostRepoDir,
    worktreePath
  );
  const startResult = yield* startBindMountSandbox({
    provider: sandboxProvider,
    hostRepoDir,
    env,
    worktreeOrRepoPath: worktreePath,
    gitMounts,
    repoDir: SANDBOX_REPO_DIR
  });
  const hostLink = { bindMountHandle: startResult.handle };
  return { ...toStarted(startResult), gitMounts, hostLink };
});
var skipHostSync = () => Effect_exports.void;
var toStarted = (startResult) => ({ handle: startResult.handle, sandboxRepoDir: startResult.worktreePath });
var reuseStartedSandboxLayer = (handle, hostLink, paths) => reuseSandboxFactoryLayer(
  {
    ...paths,
    applyToHost: hostLink.applyToHost ?? skipHostSync,
    bindMountHandle: hostLink.bindMountHandle
  },
  makeSandboxFromHandle(handle)
);
var resolveWorktreeRunDisplay = (opts, hostRepoDir, branch) => {
  const resolvedLogging = opts.logging ?? {
    type: "file",
    path: join(
      hostRepoDir,
      ".sandcastle",
      "logs",
      buildLogFilename(branch, void 0, opts.name)
    )
  };
  if (resolvedLogging.type !== "file") {
    return { resolvedLogging, runDisplayLayer: ClackDisplay.layer };
  }
  printFileDisplayStartup({
    logPath: resolvedLogging.path,
    agentName: opts.name,
    branch
  });
  return {
    resolvedLogging,
    runDisplayLayer: Layer_exports.provide(
      FileDisplay.layer(resolvedLogging.path),
      NodeFileSystem_exports.layer
    )
  };
};
var createWorktree = async (options) => {
  validateTimeoutOptions(options);
  const branch = options.branchStrategy.type === "branch" ? options.branchStrategy.branch : void 0;
  const baseBranch = options.branchStrategy.type === "branch" ? options.branchStrategy.baseBranch : void 0;
  const isMergeToHead = options.branchStrategy.type === "merge-to-head";
  const { hostRepoDir, worktreeInfo } = await Effect_exports.gen(function* () {
    const repoDir = yield* resolveCwd(options.cwd);
    const timeoutMs = options.timeouts?.worktreeCreationMs;
    yield* pruneStale(repoDir, { timeoutMs }).pipe(
      Effect_exports.catchAll(() => Effect_exports.void)
    );
    const info = yield* create(repoDir, {
      branch,
      baseBranch,
      timeoutMs
    });
    yield* Effect_exports.gen(function* () {
      yield* checkOutSubmodulesFor(void 0, {
        hostRepoDir: repoDir,
        worktreePath: info.path,
        timeoutMs: timeoutMs ?? DEFAULT_WORKTREE_CREATION_MS
      });
      if (options.copyToWorktree && options.copyToWorktree.length > 0) {
        yield* copyToWorktree(
          options.copyToWorktree,
          repoDir,
          info.path,
          options.timeouts?.copyToWorktreeMs
        );
      }
      const onWorktreeReady = options.hooks?.host?.onWorktreeReady;
      if (onWorktreeReady !== void 0 && onWorktreeReady.length > 0) {
        yield* runHostHooks(onWorktreeReady, info.path);
      }
    }).pipe(Effect_exports.onError(() => release(info.path)));
    return { hostRepoDir: repoDir, worktreeInfo: info };
  }).pipe(Effect_exports.provide(NodeContext_exports.layer), runPromise4);
  let closed = false;
  const close = async () => {
    if (closed) {
      return { preservedWorktreePath: void 0 };
    }
    closed = true;
    return Effect_exports.gen(function* () {
      const changes = yield* checkWorktreeChanges(
        worktreeInfo.path
      );
      if (changes !== "clean") {
        return { preservedWorktreePath: worktreeInfo.path };
      }
      const removed = yield* remove(worktreeInfo.path).pipe(
        Effect_exports.as(true),
        Effect_exports.catchAll(() => Effect_exports.succeed(false))
      );
      if (isMergeToHead) {
        yield* deleteTempBranchIfUnused(
          hostRepoDir,
          worktreeInfo.branch
        ).pipe(Effect_exports.catchAll(() => Effect_exports.void));
      }
      return {
        preservedWorktreePath: removed ? void 0 : worktreeInfo.path
      };
    }).pipe(
      // Removed or kept, the worktree is free for another run now.
      Effect_exports.ensuring(release(worktreeInfo.path)),
      Effect_exports.provide(NodeContext_exports.layer),
      runPromise4
    );
  };
  const worktreeInteractive = async (opts) => {
    opts.signal?.throwIfAborted();
    const { prompt, promptFile, hooks, agent: provider } = opts;
    const resolvedSandbox = opts.sandbox ?? noSandbox();
    assertInteractiveSupported(resolvedSandbox);
    const buildInteractiveArgs = provider.buildInteractiveArgs?.bind(provider);
    if (!buildInteractiveArgs) {
      throw new Error(
        `Agent provider "${provider.name}" does not support buildInteractiveArgs, required for interactive sessions.`
      );
    }
    const inner = Effect_exports.gen(function* () {
      const d = yield* Display;
      const resolved = prompt !== void 0 || promptFile !== void 0 ? yield* resolvePrompt({ prompt, promptFile }) : void 0;
      const effectiveEnv = yield* resolveWorktreeEnv(hostRepoDir, {
        agentProviderEnv: provider.env,
        sandboxProviderEnv: resolvedSandbox.env,
        overrides: opts.env
      });
      const substitutedPrompt = yield* substituteInteractivePromptArgs(
        resolved,
        {
          promptArgs: opts.promptArgs,
          hostRepoDir,
          sourceBranch: worktreeInfo.branch
        }
      );
      yield* d.intro(opts.name ?? "sandcastle interactive");
      yield* d.summary("Interactive Session", {
        Agent: opts.name ?? provider.name,
        Sandbox: resolvedSandbox.name,
        Branch: worktreeInfo.branch
      });
      const mountsToClean = [];
      let handle;
      let applyToHost = skipHostSync;
      if (resolvedSandbox.tag === "none") {
        handle = yield* Effect_exports.promise(
          async () => resolvedSandbox.create({
            worktreePath: worktreeInfo.path,
            env: effectiveEnv
          })
        );
      } else if (resolvedSandbox.tag === "isolated") {
        const startResult = yield* d.taskLog(
          "Starting sandbox",
          () => startIsolatedSandbox({
            provider: resolvedSandbox,
            hostRepoDir: worktreeInfo.path,
            env: effectiveEnv,
            copyPaths: options.copyToWorktree,
            copySourceDir: hostRepoDir
          })
        );
        ({ handle } = startResult);
        applyToHost = () => syncOut(worktreeInfo.path, startResult.handle);
      } else {
        const gitMounts = yield* resolveWorktreeGitMounts(
          hostRepoDir,
          worktreeInfo.path
        );
        mountsToClean.push(...gitMounts);
        const startResult = yield* d.taskLog(
          "Starting sandbox",
          () => startSandbox({
            provider: resolvedSandbox,
            hostRepoDir,
            env: effectiveEnv,
            worktreeOrRepoPath: worktreeInfo.path,
            gitMounts,
            repoDir: SANDBOX_REPO_DIR
          })
        );
        ({ handle } = startResult);
      }
      return yield* Effect_exports.gen(function* () {
        if (!handle.interactiveExec) {
          throw new Error(
            `Sandbox provider does not support interactiveExec. The provider must implement the optional interactiveExec method to use interactive().`
          );
        }
        const interactiveExecFn = handle.interactiveExec.bind(handle);
        const sandbox = makeSandboxFromHandle(handle);
        const { worktreePath } = handle;
        const lifecycleEffect = withSandboxLifecycle(
          {
            hostRepoDir,
            sandboxRepoDir: worktreePath,
            hooks,
            // merge-to-head: pass `undefined` so the lifecycle records the
            // host's current branch and merges the worktree's commits back into
            // it. branch strategy: pin to the worktree's branch.
            branch: isMergeToHead ? void 0 : worktreeInfo.branch,
            hostWorktreePath: worktreeInfo.path,
            applyToHost,
            timeouts: options.timeouts,
            keepSourceBranch: isMergeToHead
          },
          sandbox,
          (ctx) => Effect_exports.gen(function* () {
            const fullPrompt = resolved?.source === "template" ? yield* preprocessPrompt(
              substitutedPrompt,
              ctx,
              options.timeouts?.promptExpansionMs
            ) : substitutedPrompt;
            const interactiveArgs = buildInteractiveArgs({
              prompt: fullPrompt,
              dangerouslySkipPermissions: resolvedSandbox.tag !== "none"
            });
            const result = yield* raceAbortSignal(
              Effect_exports.promise(
                async () => interactiveExecFn(interactiveArgs, {
                  stdin: process.stdin,
                  stdout: process.stdout,
                  stderr: process.stderr,
                  cwd: worktreePath
                })
              ),
              opts.signal
            );
            return result.exitCode;
          })
        );
        const lifecycleResult = yield* lifecycleEffect;
        const exitCode = lifecycleResult.result;
        yield* d.summary("Session Complete", {
          Commits: String(lifecycleResult.commits.length),
          Branch: lifecycleResult.branch,
          "Exit code": String(exitCode)
        });
        return {
          commits: lifecycleResult.commits,
          branch: lifecycleResult.branch,
          preservedWorktreePath: void 0,
          exitCode
        };
      }).pipe(
        // Always close sandbox handle
        Effect_exports.ensuring(
          Effect_exports.promise(
            async () => handle.close().catch(() => void 0)
          ).pipe(Effect_exports.andThen(removeMountTempDirs(mountsToClean)))
        )
      );
    });
    try {
      return await runPromise4(
        inner.pipe(
          Effect_exports.provide(
            Layer_exports.mergeAll(
              ClackDisplay.layer,
              NodeContext_exports.layer,
              NodeFileSystem_exports.layer
            )
          )
        )
      );
    } catch (error) {
      opts.signal?.throwIfAborted();
      throw error;
    }
  };
  const worktreeRun = async (opts) => {
    opts.signal?.throwIfAborted();
    const { prompt, promptFile, hooks, agent: provider } = opts;
    const sandboxProvider = opts.sandbox;
    const maxIterations = opts.maxIterations ?? 1;
    validateTimeoutOptions(opts);
    const isResuming = opts.resumeSession !== void 0 && opts.resumeSession !== "";
    if (isResuming && maxIterations > 1) {
      throw new Error(
        "resumeSession cannot be combined with maxIterations > 1. Resume applies to iteration 1 only; multi-iteration resume semantics are not supported."
      );
    }
    if (isResuming) {
      await assertResumeSessionExists({
        provider,
        sandboxTag: sandboxProvider.tag,
        hostRepoDir,
        resumeSession: opts.resumeSession
      });
    }
    const inner = Effect_exports.gen(function* () {
      const resolved = yield* resolvePrompt({ prompt, promptFile });
      const rawPrompt = resolved.text;
      const isInlinePrompt = resolved.source === "inline";
      const effectiveEnv = yield* resolveWorktreeEnv(hostRepoDir, {
        agentProviderEnv: provider.env,
        sandboxProviderEnv: sandboxProvider.env,
        overrides: opts.env
      });
      const userArgs = opts.promptArgs ?? {};
      let resolvedPrompt;
      if (isInlinePrompt) {
        yield* validateNoArgsWithInlinePrompt(userArgs);
        resolvedPrompt = rawPrompt;
      } else {
        yield* validateNoBuiltInArgOverride(userArgs);
        const currentHostBranch = yield* getCurrentBranch(hostRepoDir);
        const effectiveArgs = {
          SOURCE_BRANCH: worktreeInfo.branch,
          TARGET_BRANCH: currentHostBranch,
          ...userArgs
        };
        const builtInArgKeysSet = new Set(BUILT_IN_PROMPT_ARG_KEYS);
        resolvedPrompt = yield* substitutePromptArgs(
          rawPrompt,
          effectiveArgs,
          builtInArgKeysSet
        );
      }
      const {
        handle,
        sandboxRepoDir,
        gitMounts: mountsToClean,
        hostLink
      } = yield* startWorktreeRunSandbox(sandboxProvider, {
        hostRepoDir,
        worktreePath: worktreeInfo.path,
        env: effectiveEnv,
        copyPaths: options.copyToWorktree
      });
      const { resolvedLogging, runDisplayLayer } = resolveWorktreeRunDisplay(
        opts,
        hostRepoDir,
        worktreeInfo.branch
      );
      const runLayer = Layer_exports.mergeAll(
        reuseStartedSandboxLayer(handle, hostLink, {
          hostWorktreePath: worktreeInfo.path,
          sandboxRepoPath: sandboxRepoDir
        }),
        runDisplayLayer,
        agentStreamEmitterLayer(buildAgentStreamHandler(resolvedLogging))
      );
      const result = yield* Effect_exports.gen(function* () {
        const display = yield* Display;
        yield* display.intro(opts.name ?? "sandcastle");
        const orchestrateResult = yield* orchestrate({
          hostRepoDir,
          iterations: maxIterations,
          hooks,
          prompt: resolvedPrompt,
          // merge-to-head: pass `undefined` so the lifecycle records the host's
          // current branch and routes through the merge step. branch strategy:
          // pin to the worktree's branch so commits stay there.
          branch: isMergeToHead ? void 0 : worktreeInfo.branch,
          provider,
          completionSignal: opts.completionSignal,
          idleTimeoutSeconds: opts.idleTimeoutSeconds,
          completionTimeoutSeconds: opts.completionTimeoutSeconds,
          name: opts.name,
          resumeSession: opts.resumeSession,
          signal: opts.signal,
          skipPromptExpansion: isInlinePrompt,
          timeouts: options.timeouts,
          keepSourceBranch: isMergeToHead
        });
        const completion = buildCompletionMessage(
          orchestrateResult.completionSignal,
          orchestrateResult.iterations.length
        );
        yield* display.status(completion.message, completion.severity);
        for (const line of buildContextWindowLines(
          orchestrateResult.iterations
        )) {
          yield* display.text(line);
        }
        return orchestrateResult;
      }).pipe(
        Effect_exports.provide(runLayer),
        // Always close sandbox handle
        Effect_exports.ensuring(
          Effect_exports.promise(
            async () => handle.close().catch(() => void 0)
          ).pipe(Effect_exports.andThen(removeMountTempDirs(mountsToClean)))
        )
      );
      return {
        iterations: result.iterations,
        completionSignal: result.completionSignal,
        stdout: result.stdout,
        commits: result.commits,
        branch: result.branch,
        logFilePath: resolvedLogging.type === "file" ? resolvedLogging.path : void 0
      };
    });
    try {
      return await runPromise4(
        inner.pipe(
          Effect_exports.provide(
            Layer_exports.mergeAll(
              ClackDisplay.layer,
              NodeContext_exports.layer,
              NodeFileSystem_exports.layer
            )
          )
        )
      );
    } catch (error) {
      opts.signal?.throwIfAborted();
      throw error;
    }
  };
  const worktreeCreateSandbox = async (opts) => createSandboxFromWorktree({
    branch: worktreeInfo.branch,
    worktreePath: worktreeInfo.path,
    hostRepoDir,
    sandbox: opts.sandbox,
    hooks: opts.hooks,
    // Isolated sandboxes sync in via git bundle, so the worktree's own
    // copyToWorktree files (often gitignored) must be copied in as well.
    copyToWorktree: opts.sandbox.tag === "isolated" ? [...options.copyToWorktree ?? [], ...opts.copyToWorktree ?? []] : opts.copyToWorktree,
    timeouts: opts.timeouts,
    branchStrategy: options.branchStrategy,
    _test: opts._test
  });
  return {
    branch: worktreeInfo.branch,
    worktreePath: worktreeInfo.path,
    run: worktreeRun,
    interactive: worktreeInteractive,
    createSandbox: worktreeCreateSandbox,
    close,
    async [Symbol.asyncDispose]() {
      await close();
    }
  };
};

// src/AgentError.ts
var AgentError2 = AgentError;

// src/CwdError.ts
var CwdError2 = CwdError;

// src/SyncOutPathError.ts
var SyncOutPathError2 = SyncOutPathError;

export { AgentError2 as AgentError, CwdError2 as CwdError, Output, StructuredOutputError, SyncOutPathError2 as SyncOutPathError, createSandbox, createWorktree, interactive, run };
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map