// Parallel Planner with Review, with OpenCode in a native sandbox: the
// parallel-planner-with-review template, run with OpenCode in Bubblewrap
// (Linux, WSL2) or Seatbelt (macOS). Each configured model is asked to answer
// before any work starts. Usage: npx tsx .sandcastle/main.mts

import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { bwrap } from "@ai-hero/sandcastle/sandboxes/bwrap";
import { seatbelt } from "@ai-hero/sandcastle/sandboxes/seatbelt";
import { z } from "zod";
// The planner emits its plan as JSON inside <plan> tags; Output.object
// extracts it and checks it against this schema (any Standard Schema works).
const planSchema = z.object({
  issues: z.array(
    z.object({ id: z.string(), title: z.string(), branch: z.string() }),
  ),
});

// True when `branch` has commits the current branch doesn't. The review and
// merge phases ask git rather than trusting this cycle's `commits`: a branch
// an earlier cycle advanced but never merged gets no new commits when its
// issue comes round again, and would never be reviewed.
const isAheadOfHead = async (branch: string): Promise<boolean> => {
  const git = spawn("git", ["rev-list", "--count", `HEAD..${branch}`], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(git, "close");
  let count = "";
  git.stdout.on("data", (chunk: Buffer) => {
    count = `${count}${chunk.toString()}`;
  });
  await closed;
  return git.exitCode === 0 && Number(count.trim()) > 0;
};
const MAX_ITERATIONS = 10; // Model per role, declared once so a run's name and its agent can't drift
// apart. `sandcastle init` fills each from its `--model`; give a role a
// stronger model by changing its line.
const MODELS = {
  planner: "{{MODEL}}",
  implementer: "{{MODEL}}",
  reviewer: "{{MODEL}}",
  merger: "{{MODEL}}",
} as const;
// The run name shows in the startup banner and the log file's name, so a
// role, its model and the start time say which model answered.
const runName = (role: keyof typeof MODELS): string =>
  `${role}/${MODELS[role].split("/").at(-1)} ${new Date().toISOString().slice(0, 19).replaceAll("T", " ")}Z`;

// A native sandbox has a private home, so its OpenCode can't see yours, nor
// the providers in your opencode.json. That file is passed in as agent config,
// which mounts nothing.
const hostConfigPath = join(
  process.env["XDG_CONFIG_HOME"] ?? join(homedir(), ".config"),
  "opencode",
  "opencode.json",
);
// OpenCode's config, and perhaps the two keys Sandcastle sets itself, which
// `OpenCodeConfig` leaves out.
type HostConfig = sandcastle.OpenCodeConfig & {
  model?: string;
  default_agent?: string;
};
const isHostConfig = (value: unknown): value is HostConfig =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const hostOpenCodeConfig = async (): Promise<
  sandcastle.OpenCodeConfig | undefined
> => {
  const text = await readFile(hostConfigPath, "utf8").catch(() => undefined);
  if (text === undefined) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(text);
  if (!isHostConfig(parsed)) {
    throw new Error(`${hostConfigPath} is not a JSON object.`);
  }
  const config: HostConfig = { ...parsed };
  delete config.model;
  delete config.default_agent;
  return config;
};
const hostConfig = await hostOpenCodeConfig();
const openCode = (role: keyof typeof MODELS) =>
  sandcastle.opencode(MODELS[role], { config: hostConfig });
// Install hooks only for worktree phases (execute + review): planner and
// merger run in the real checkout, where an install would rewrite the host's
// node_modules. A cold install takes longer than a hook's default minute.
const installHooks = {
  sandbox: {
    onSandboxReady: [
      {
        command: "npm install --no-audit --no-fund --prefer-offline",
        timeoutMs: 300_000,
      },
    ],
  },
};

// Copy node_modules from the host into the worktree before each execute
// sandbox starts; the hook above is the safety net. Safe only with a worktree.
const copyToWorktree = ["node_modules"];
// An npm cache only sandboxes use, so installs don't start cold in each
// sandbox's private home. Not the host's own ~/.npm, which a sandbox could
// write to through its mount.
const npmCacheDir = join(homedir(), ".cache", "sandcastle", "npm");
await mkdir(npmCacheDir, { recursive: true });
// Options of both native providers. A native sandbox inherits none of the
// host shell's environment: secrets travel in .sandcastle/.env.
const options = {
  env: { npm_config_cache: npmCacheDir },
  mounts: [{ hostPath: npmCacheDir, sandboxPath: npmCacheDir }],
};

// Seatbelt on macOS (14+), Bubblewrap on Linux and WSL2. Both fail loudly
// when they can't run: neither falls back to running the agent unsandboxed.
const nativeSandbox = () =>
  process.platform === "darwin" ? seatbelt(options) : bwrap(options);
// A provider can retire a model without removing it from its model list, and
// a loop finds out only when a run fails mid-pipeline, so each configured
// model is asked to answer once first. Each runs standalone on a throwaway
// home: standalone runs sharing the host's OpenCode database race on updates.
const askModel = async (
  model: string,
): Promise<{ ok: boolean; detail: string }> => {
  const scratch = await mkdtemp(join(tmpdir(), "sandcastle-preflight-"));
  const child = execFile(
    "opencode",
    ["--standalone", "run", "--model", model, "Reply with exactly: OK"],
    {
      timeout: 60_000,
      cwd: tmpdir(),
      env: {
        ...process.env,
        XDG_DATA_HOME: join(scratch, "data"),
        XDG_STATE_HOME: join(scratch, "state"),
      },
    },
  );
  let stderr = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    stderr = `${stderr}${chunk.toString()}`;
  });
  const closed = once(child, "close");
  try {
    await closed;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  return child.exitCode === 0
    ? { ok: true, detail: "" }
    : { ok: false, detail: stderr.trim() };
};
const preflightModels = async (): Promise<void> => {
  console.log("Preflight: verifying each configured model responds...");
  const models = [...new Set(Object.values(MODELS))];
  const answers = await Promise.all(models.map((model) => askModel(model)));
  const failed: string[] = [];
  for (const [role, model] of Object.entries(MODELS)) {
    const answer = answers.at(models.indexOf(model));
    if (answer?.ok !== true) {
      console.log(`  ✗ ${role}: ${model} — ${answer?.detail ?? ""}`);
      failed.push(role);
      continue;
    }
    console.log(`  ✓ ${role}: ${model}`);
  }
  if (failed.length > 0) {
    throw new Error(
      `Preflight failed for: ${failed.join(", ")}. See above, then update MODELS.`,
    );
  }
};

await preflightModels();

for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
  console.log(`\n=== Iteration ${iteration}/${MAX_ITERATIONS} ===\n`);

  // Phase 1: Plan. One iteration is enough: the planner reads and reasons,
  // and structured output requires it. Throws StructuredOutputError when the
  // plan is missing or invalid, which aborts the loop.
  const plan = await sandcastle.run({
    sandbox: nativeSandbox(),
    name: runName("planner"),
    maxIterations: 1,
    agent: openCode("planner"),
    promptFile: "./.sandcastle/plan-prompt.md",
    output: sandcastle.Output.object({ tag: "plan", schema: planSchema }),
  });
  const { issues } = plan.output;
  if (issues.length === 0) {
    // No unblocked work: everything is done, or everything is blocked.
    console.log("No unblocked issues to work on. Exiting.");
    break;
  }

  console.log(`Planning complete. ${issues.length} issue(s) in parallel:`);
  for (const issue of issues) {
    console.log(`  ${issue.id}: ${issue.title} → ${issue.branch}`);
  }

  // Phase 2: Execute + Review. One sandbox per issue, so the implementer and
  // the reviewer share it. Promise.allSettled keeps one failing pipeline
  // from cancelling the others.
  const settled = await Promise.allSettled(
    issues.map(async (issue) => {
      const sandbox = await sandcastle.createSandbox({
        branch: issue.branch,
        sandbox: nativeSandbox(),
        hooks: installHooks,
        copyToWorktree,
      });
      try {
        const implement = await sandbox.run({
          name: runName("implementer"),
          maxIterations: 100,
          agent: openCode("implementer"),
          promptFile: "./.sandcastle/implement-prompt.md",
          promptArgs: {
            TASK_ID: issue.id,
            ISSUE_TITLE: issue.title,
            BRANCH: issue.branch,
          },
        });

        // Review whenever the branch is ahead of the current branch, not only
        // when this run committed: an earlier cycle may have committed and
        // then failed before its review.
        if (await isAheadOfHead(issue.branch)) {
          const review = await sandbox.run({
            name: runName("reviewer"),
            maxIterations: 1,
            agent: openCode("reviewer"),
            promptFile: "./.sandcastle/review-prompt.md",
            promptArgs: { BRANCH: issue.branch },
          });
          // Each run reports only its own commits; the merge phase wants all.
          return {
            ...review,
            commits: [...implement.commits, ...review.commits],
          };
        }

        return implement;
      } finally {
        await sandbox.close();
      }
    }),
  );

  // Only branches ahead of the current branch go to the merge phase, whichever
  // cycle made their commits. Each was reviewed in this cycle.
  const finishedIssues: typeof issues = [];
  for (const [i, issue] of issues.entries()) {
    const outcome = settled[i];
    if (outcome?.status === "rejected") {
      console.error(
        `  ✗ ${issue.id} (${issue.branch}) failed: ${outcome.reason}`,
      );
    } else if (outcome?.status === "fulfilled") {
      finishedIssues.push(issue);
    }
  }
  const ahead = await Promise.all(
    finishedIssues.map((issue) => isAheadOfHead(issue.branch)),
  );
  const completedIssues = finishedIssues.filter((_, i) => ahead[i] === true);
  const completedBranches = completedIssues.map((i) => i.branch);

  console.log(
    `\nExecution complete. ${completedBranches.length} branch(es) ahead of HEAD:`,
  );
  console.log(completedBranches.map((b) => `  ${b}`).join("\n"));

  if (completedBranches.length === 0) {
    console.log("No branches ahead of HEAD. Nothing to merge.");
    continue;
  }

  // Phase 3: Merge. One agent merges every completed branch into the current
  // branch, resolving conflicts and running tests, and closes the issues.
  await sandcastle.run({
    sandbox: nativeSandbox(),
    name: runName("merger"),
    maxIterations: 1,
    agent: openCode("merger"),
    promptFile: "./.sandcastle/merge-prompt.md",
    promptArgs: {
      BRANCHES: completedBranches.map((b) => `- ${b}`).join("\n"),
      ISSUES: completedIssues.map((i) => `- ${i.id}: ${i.title}`).join("\n"),
    },
  });

  console.log("\nBranches merged.");
}

console.log("\nAll done.");
