// Parallel Planner with Review (OpenCode in Bubblewrap/Seatbelt). Usage: npx tsx .sandcastle/main.mts

import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { bwrap } from "@ai-hero/sandcastle/sandboxes/bwrap";
import { seatbelt } from "@ai-hero/sandcastle/sandboxes/seatbelt";
import { z } from "zod";

const planSchema = z.object({
  issues: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      branch: z.string(),
      // The blockers the tracker records for this issue that are still
      // open: [] when it records none, or none of them are open.
      blockedBy: z.array(z.string()).default([]),
    }),
  ),
});

// Ask git so an earlier cycle's unmerged commits still get reviewed and merged.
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
const idleTimeoutSessionId = (error: unknown): string | undefined =>
  typeof error === "object" &&
  error !== null &&
  "_tag" in error &&
  error._tag === "AgentIdleTimeoutError" &&
  "sessionId" in error &&
  typeof error.sessionId === "string" &&
  error.sessionId.length > 0
    ? error.sessionId
    : undefined;
const MAX_ITERATIONS = 10;
const MODELS = {
  planner: "{{MODEL}}",
  implementer: "{{MODEL}}",
  reviewer: "{{MODEL}}",
  merger: "{{MODEL}}",
} as const;
const runName = (role: keyof typeof MODELS): string =>
  `${role}/${MODELS[role].split("/").at(-1)} ${new Date().toISOString().slice(0, 19).replaceAll("T", " ")}Z`;

// Pass host opencode.json as agent config so the private sandbox home sees providers without mounting ~/.
const hostConfigPath = join(
  process.env["XDG_CONFIG_HOME"] ?? join(homedir(), ".config"),
  "opencode",
  "opencode.json",
);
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
  if (text === undefined) return undefined;
  const parsed: unknown = JSON.parse(text);
  if (!isHostConfig(parsed))
    throw new Error(`${hostConfigPath} is not a JSON object.`);
  const config: HostConfig = { ...parsed };
  delete config.model;
  delete config.default_agent;
  return config;
};
const hostConfig = await hostOpenCodeConfig();
const openCode = (role: keyof typeof MODELS) =>
  sandcastle.opencode(MODELS[role], { config: hostConfig });
const runReview = async (
  sandbox: Awaited<ReturnType<typeof sandcastle.createSandbox>>,
  issue: z.infer<typeof planSchema>["issues"][number],
): Promise<sandcastle.SandboxRunResult> => {
  try {
    const review = await sandbox.run({
      name: runName("reviewer"),
      maxIterations: 1,
      agent: openCode("reviewer"),
      promptFile: "./.sandcastle/review-prompt.md",
      promptArgs: { BRANCH: issue.branch },
    });
    return review;
  } catch (error) {
    const sessionId = idleTimeoutSessionId(error);
    if (sessionId === undefined) throw error;
    console.warn(
      `  ⚠ ${issue.id} (${issue.branch}) reviewer hit idle timeout; resuming session ${sessionId} once.`,
    );
    return sandbox.run({
      name: runName("reviewer"),
      maxIterations: 1,
      agent: openCode("reviewer"),
      resumeSession: sessionId,
      prompt:
        "Your previous turn hit the idle timeout with no output. Check `git status` and `git diff`, finish verifying your changes without long silent loops or background commands, commit verified refinements (or revert them if unneeded), and output <promise>COMPLETE</promise>.",
    });
  }
};
// Install hooks only for worktree phases (planner/merger run on the host checkout).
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
const copyToWorktree = ["node_modules"];
const npmCacheDir = join(homedir(), ".cache", "sandcastle", "npm");
await mkdir(npmCacheDir, { recursive: true });
const options = {
  env: { npm_config_cache: npmCacheDir },
  mounts: [{ hostPath: npmCacheDir, sandboxPath: npmCacheDir }],
};
const nativeSandbox = () =>
  process.platform === "darwin" ? seatbelt(options) : bwrap(options);
// Verify each configured model responds on a throwaway OpenCode DB before starting.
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

  // The schema's default fills blockedBy when Output.object validates the
  // plan. A plan that skipped validation (a stub agent, a hand edit) may
  // omit the field: treat it as no blockers instead of crashing the run.
  for (const issue of issues) {
    issue.blockedBy ??= [];
  }

  if (issues.length === 0) {
    // No unblocked work: everything is done, or everything is blocked.
    console.log("No unblocked issues to work on. Exiting.");
    break;
  }

  console.log(`Planning complete. ${issues.length} issue(s) in parallel:`);
  for (const issue of issues) {
    console.log(`  ${issue.id}: ${issue.title} → ${issue.branch}`);
  }

  // Recorded dependencies outrank the plan. The planner is told to include
  // only unblocked issues, but the plan is a model's answer, not a fact:
  // an issue whose `blockedBy` still names an open issue is deferred to a
  // later wave — planned again next iteration, once its blockers have
  // merged. When every planned issue is blocked the wave keeps the plan:
  // that is the plan's all-blocked escape hatch, and dropping everything
  // would leave the loop nothing to merge and nothing to unblock.
  const deferred = issues.filter((issue) => issue.blockedBy.length > 0);
  const wave =
    deferred.length === issues.length
      ? issues
      : issues.filter((issue) => issue.blockedBy.length === 0);
  for (const issue of deferred) {
    console.log(
      `  ⚠ ${issue.id} (${issue.branch}) is blocked by open issue(s) ${issue.blockedBy.join(", ")}`,
    );
  }
  if (wave === issues && deferred.length > 0) {
    console.log(
      "  Every planned issue is blocked by an open one — dispatching the plan anyway, as the only way forward.",
    );
  }

  // Phase 2: Execute + Review. One sandbox per issue, so the implementer and
  // the reviewer share it. Promise.allSettled keeps one failing pipeline
  // from cancelling the others.
  const settled = await Promise.allSettled(
    wave.map(async (issue) => {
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
          const review = await runReview(sandbox, issue);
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
  for (const [i, issue] of wave.entries()) {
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
