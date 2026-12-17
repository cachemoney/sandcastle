import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  BindMountSandboxHandle,
  BindMountSandboxProvider,
  ExecResult,
} from "@ai-hero/sandcastle";
import {
  createBindMountSandboxProvider,
  createSandbox,
  opencode,
  run,
} from "@ai-hero/sandcastle";

// `opencode run` runs standalone on OpenCode v2 (ADR 0028): a native sandbox
// shares the host's network, and the background service's port can already
// belong to the host's OpenCode (#1694). v1 has no such flag, so `opencode()`
// reads `opencode --version` in the sandbox, once per sandbox.

const MODEL = "zai/glm-5.3-flash";
const SESSION_ID = "ses_run";
const RUN = `opencode run --format json --model '${MODEL}' --dangerously-skip-permissions`;
const SESSION_JSON = JSON.stringify({
  info: { id: SESSION_ID },
  messages: [],
});

/** Git config for the sandbox's own git: none of the repository's programs. */
const SANDBOX_GIT_ENV = {
  GIT_CONFIG_COUNT: "2",
  GIT_CONFIG_KEY_0: "core.hooksPath",
  GIT_CONFIG_VALUE_0: "/dev/null",
  GIT_CONFIG_KEY_1: "core.fsmonitor",
  GIT_CONFIG_VALUE_1: "false",
};

/** The v1 CLI as `opencode-ai@1.19.6` reports itself. */
const V1 = { version: "1.19.6\n", shape: "v1" } as const;
/** The v2 CLI as `@opencode/cli@2.4.3` reports itself. */
const V2 = { version: "opencode v2.4.3\n", shape: "v2" } as const;
type Cli = typeof V1 | typeof V2;

const ok = (stdout = ""): ExecResult => ({ stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string): ExecResult => ({
  stdout: "",
  stderr,
  exitCode: 1,
});

/** The first line of an OpenCode run: the session it belongs to. */
const STEP_START = JSON.stringify({
  type: "step_start",
  sessionID: SESSION_ID,
  part: { type: "step-start" },
});

/** An OpenCode stream event carrying `text`. */
const text = (t: string): string =>
  JSON.stringify({
    type: "text",
    sessionID: SESSION_ID,
    part: { type: "text", text: t },
  });

/** The file an export command is redirected to. */
const exportTarget = (command: string): string =>
  / > '(?<file>[^']+)'$/u.exec(command)?.groups?.file ?? "";

/** What the sandbox has been asked so far. */
interface Asked {
  readonly version: () => number;
  readonly runs: () => readonly string[];
  readonly sandboxes: () => number;
  /** The one sandbox the provider made. */
  readonly sandbox: () => BindMountSandboxHandle;
}

/**
 * A bind-mount sandbox provider whose `opencode` behaves like `cli`. The
 * agent finishes on its `finishOn` run, and works without finishing before
 * that. v1 rejects `--standalone` as the real CLI does. Everything else the
 * sandbox runs is git, and runs on the host in the worktree.
 */
const sandboxWith = (cli: Cli, finishOn: number) => {
  let versions = 0;
  const runs: string[] = [];
  const handles: BindMountSandboxHandle[] = [];

  const answer = (command: string, worktree: string): ExecResult => {
    if (command === "opencode --version") {
      versions += 1;
      return ok(cli.version);
    }
    if (command.startsWith("opencode run ")) {
      runs.push(command);
      if (cli.shape === "v1" && command.includes("--standalone")) {
        return fail('ERROR\n  Unexpected argument: "--standalone"');
      }
      const last = text(
        runs.length >= finishOn ? "<promise>COMPLETE</promise>" : "working",
      );
      return ok(`${STEP_START}\n${last}\n`);
    }
    if (
      command.startsWith("opencode session export ") ||
      command.startsWith("opencode export ")
    ) {
      writeFileSync(exportTarget(command), SESSION_JSON);
      return ok();
    }
    return ok(
      execFileSync("sh", ["-c", command], {
        cwd: worktree,
        encoding: "utf8",
        env: { ...process.env, ...SANDBOX_GIT_ENV },
      }),
    );
  };

  const provider = createBindMountSandboxProvider({
    name: `opencode-${cli.shape}`,
    create: async (options): Promise<BindMountSandboxHandle> => {
      const handle: BindMountSandboxHandle = {
        worktreePath: options.worktreePath,
        exec: async (command) => answer(command, options.worktreePath),
        // The fake's sandbox paths are host paths: a copy is a copy.
        copyFileIn: async (from, to) => {
          cpSync(from, to);
        },
        copyFileOut: async (from, to) => {
          mkdirSync(path.dirname(to), { recursive: true });
          cpSync(from, to);
        },
        close: async () => undefined,
      };
      handles.push(handle);
      return handle;
    },
  });
  const asked: Asked = {
    version: () => versions,
    runs: () => [...runs],
    sandboxes: () => handles.length,
    sandbox: () => onlySandbox(handles),
  };
  return { provider, asked };
};

/** The one sandbox a provider made. */
const onlySandbox = (
  handles: readonly BindMountSandboxHandle[],
): BindMountSandboxHandle => {
  if (handles.length !== 1 || handles[0] === undefined) {
    throw new Error(`expected one sandbox, got ${handles.length}`);
  }
  return handles[0];
};

describe("opencode run on each OpenCode CLI version", () => {
  let root = "";
  let repo = "";
  let log = "";

  /** Plain git, as a user would run it. */
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

  const agent = () => opencode(MODEL, { captureSessions: false });
  const logging = () => ({ type: "file", path: log }) as const;

  beforeEach(() => {
    root = realpathSync(
      mkdtempSync(path.join(tmpdir(), "e2e-opencode-standalone-")),
    );
    repo = path.join(root, "repo");
    log = path.join(root, "run.log");
    git(root, "init", "-q", "-b", "main", repo);
    writeFileSync(path.join(repo, "a.txt"), "a\n");
    git(repo, "add", ".");
    git(
      repo,
      "-c",
      "user.name=T",
      "-c",
      "user.email=t@t",
      "commit",
      "-q",
      "-m",
      "init",
    );
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  /** One run of `agent` in a sandbox on a worktree of the repo. */
  const runIn = async (
    provider: BindMountSandboxProvider,
    agentProvider: ReturnType<typeof opencode>,
    maxIterations?: number,
  ) => {
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: provider,
    });
    try {
      await sandbox.run({
        agent: agentProvider,
        maxIterations,
        prompt: "Finish the task.",
        logging: logging(),
      });
    } finally {
      await sandbox.close();
    }
  };

  it("runs standalone on v2", async () => {
    const { provider, asked } = sandboxWith(V2, 2);
    await runIn(provider, agent(), 2);
    expect(asked.runs()).toStrictEqual([
      `${RUN} --standalone`,
      `${RUN} --standalone`,
    ]);
  });

  it("leaves v1's command as it was, since v1 has no such flag", async () => {
    const { provider, asked } = sandboxWith(V1, 2);
    await runIn(provider, agent(), 2);
    expect(asked.runs()).toStrictEqual([RUN, RUN]);
  });

  it("reads the version once per sandbox, however many iterations run", async () => {
    const { provider, asked } = sandboxWith(V2, 2);
    await runIn(provider, agent(), 2);
    expect({
      sandboxes: asked.sandboxes(),
      versions: asked.version(),
    }).toStrictEqual({ sandboxes: 1, versions: 1 });
  });

  it("keeps extraArgs after the flag", async () => {
    const { provider, asked } = sandboxWith(V2, 1);
    await runIn(
      provider,
      opencode(MODEL, {
        captureSessions: false,
        extraArgs: ["--title", "a title"],
      }),
    );
    expect(asked.runs()).toStrictEqual([
      `${RUN} --standalone '--title' 'a title'`,
    ]);
  });

  it("shares that one reading with session capture", async () => {
    const { provider, asked } = sandboxWith(V2, 1);
    const sessions = path.join(root, "sessions");
    const capturing = opencode(MODEL, {
      sessionStorage: { hostSessionsDir: sessions },
    });
    const sandbox = await createSandbox({
      branch: "w",
      cwd: repo,
      sandbox: provider,
    });
    try {
      await sandbox.run({
        agent: capturing,
        prompt: "Finish the task.",
        logging: logging(),
      });
      // A second capture of the same sandbox reads no version again.
      await capturing.sessionStorage.captureToHost({
        hostCwd: repo,
        sandboxCwd: "/home/agent/workspace",
        sessionId: SESSION_ID,
        handle: asked.sandbox(),
      });
    } finally {
      await sandbox.close();
    }
    expect(asked.version()).toBe(1);
    await expect(
      capturing.sessionStorage.readHostSession(repo, SESSION_ID),
    ).resolves.toBe(SESSION_JSON);
  });

  it("gets the flag through run() too", async () => {
    const { provider, asked } = sandboxWith(V2, 1);
    await run({
      agent: agent(),
      sandbox: provider,
      cwd: repo,
      prompt: "Finish the task.",
      logging: logging(),
    });
    expect(asked.runs()).toStrictEqual([`${RUN} --standalone`]);
  });
});
