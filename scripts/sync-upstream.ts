// Sync `main` with upstream `mattpocock/sandcastle`, rebase `cachemoney/main`
// onto it, and run the fork's local verification gate (ADR 0025).
//
//   npx tsx scripts/sync-upstream.ts              sync, rebase, range-diff, verify
//   npx tsx scripts/sync-upstream.ts --check-only run only the verification gate
//   npx tsx scripts/sync-upstream.ts --skip-verify sync and rebase without checks
//   npx tsx scripts/sync-upstream.ts --no-fetch   sync against local upstream/main

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { SyncOptions } from "./sync-upstream-core.ts";
import {
  FORK_BRANCH,
  UPSTREAM_BRANCH,
  UPSTREAM_REMOTE,
  buildVerifySteps,
  parseSyncArgs,
} from "./sync-upstream-core.ts";

const ROOT = join(import.meta.dirname, "..");

const runCapture = (command: string, args: readonly string[]): string => {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  if (result.error !== undefined || result.status !== 0) {
    const stderr = result.stderr.trim();
    const detail =
      stderr.length > 0
        ? stderr
        : (result.error?.message ?? `exit ${String(result.status)}`);
    throw new Error(`${command} ${args.join(" ")} failed: ${detail}`);
  }
  return result.stdout;
};

const tryCapture = (
  command: string,
  args: readonly string[],
): string | undefined => {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  return result.error === undefined && result.status === 0
    ? result.stdout
    : undefined;
};

const runStream = (command: string, args: readonly string[]): number => {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error !== undefined) {
    throw result.error;
  }
  return result.status ?? 1;
};

const ensureCleanTree = (): void => {
  const rebaseMerge = resolve(
    ROOT,
    runCapture("git", ["rev-parse", "--git-path", "rebase-merge"]).trim(),
  );
  const rebaseApply = resolve(
    ROOT,
    runCapture("git", ["rev-parse", "--git-path", "rebase-apply"]).trim(),
  );
  if (existsSync(rebaseMerge) || existsSync(rebaseApply)) {
    throw new Error(
      "A rebase is already in progress. Finish (`git rebase --continue`) or abort (`git rebase --abort`) first.",
    );
  }
  const dirty = runCapture("git", ["status", "--porcelain"]).trim();
  if (dirty !== "") {
    throw new Error(
      `The working tree has uncommitted changes; commit or stash them first.\n${dirty}`,
    );
  }
};

const ensureUpstreamRemote = (upstreamUrl: string): void => {
  const existing = tryCapture("git", ["remote", "get-url", UPSTREAM_REMOTE]);
  if (existing === undefined) {
    runCapture("git", ["remote", "add", UPSTREAM_REMOTE, upstreamUrl]);
    console.log(`Added remote ${UPSTREAM_REMOTE} -> ${upstreamUrl}`);
  }
};

const fetchUpstream = (noFetch: boolean): void => {
  if (noFetch) {
    return;
  }
  console.log(`Fetching ${UPSTREAM_REMOTE}/${UPSTREAM_BRANCH}...`);
  if (runStream("git", ["fetch", UPSTREAM_REMOTE, UPSTREAM_BRANCH]) !== 0) {
    throw new Error(`Failed to fetch ${UPSTREAM_REMOTE}/${UPSTREAM_BRANCH}.`);
  }
  tryCapture("git", ["fetch", "origin", UPSTREAM_BRANCH]);
};

const fastForwardMain = (preBase: string): string => {
  const upstreamRef = `${UPSTREAM_REMOTE}/${UPSTREAM_BRANCH}`;
  const upstreamTip = runCapture("git", ["rev-parse", upstreamRef]).trim();
  const isAncestor = tryCapture("git", [
    "merge-base",
    "--is-ancestor",
    UPSTREAM_BRANCH,
    upstreamRef,
  ]);
  if (isAncestor === undefined) {
    throw new Error(
      `Local ${UPSTREAM_BRANCH} (${preBase.slice(0, 7)}) has diverged from ${upstreamRef} (${upstreamTip.slice(0, 7)}). Per ADR 0025, ${UPSTREAM_BRANCH} must only fast-forward.`,
    );
  }
  const currentBranch = runCapture("git", [
    "rev-parse",
    "--abbrev-ref",
    "HEAD",
  ]).trim();
  if (currentBranch === UPSTREAM_BRANCH) {
    if (runStream("git", ["merge", "--ff-only", upstreamRef]) !== 0) {
      throw new Error(`Failed to fast-forward ${UPSTREAM_BRANCH}.`);
    }
  } else {
    runCapture("git", [
      "update-ref",
      `refs/heads/${UPSTREAM_BRANCH}`,
      upstreamTip,
    ]);
  }
  return currentBranch;
};

const rebaseForkBranch = (currentBranch: string): boolean => {
  if (currentBranch !== FORK_BRANCH) {
    runCapture("git", ["checkout", FORK_BRANCH]);
  }
  console.log(`Rebasing ${FORK_BRANCH} onto ${UPSTREAM_BRANCH}...`);
  if (runStream("git", ["rebase", UPSTREAM_BRANCH]) !== 0) {
    console.error(
      [
        "",
        "Rebase stopped with conflicts. Resolve them, then run:",
        "  git status",
        "  git rebase --continue",
        "  npx tsx scripts/sync-upstream.ts --check-only",
      ].join("\n"),
    );
    return false;
  }
  return true;
};

const syncBranches = (options: SyncOptions): boolean => {
  ensureCleanTree();
  ensureUpstreamRemote(options.upstreamUrl);
  fetchUpstream(options.noFetch);

  const preBase = runCapture("git", ["rev-parse", UPSTREAM_BRANCH]).trim();
  const preTip = runCapture("git", ["rev-parse", FORK_BRANCH]).trim();
  const currentBranch = fastForwardMain(preBase);

  if (!rebaseForkBranch(currentBranch)) {
    return false;
  }

  const newBase = runCapture("git", ["rev-parse", UPSTREAM_BRANCH]).trim();
  if (preBase === newBase) {
    console.log(`${UPSTREAM_BRANCH} is already up to date with upstream.`);
  } else {
    console.log("\nRange-diff of rebased fork commits:");
    runStream("git", [
      "range-diff",
      `${preBase}..${preTip}`,
      `${UPSTREAM_BRANCH}..${FORK_BRANCH}`,
    ]);
  }
  return true;
};

const runVerifyGate = (): boolean => {
  const steps = buildVerifySteps(process.platform);
  for (const step of steps) {
    const label = `${step.command} ${step.args.join(" ")}`;
    console.log(`\n==> ${label}`);
    if (runStream(step.command, step.args) !== 0) {
      console.error(`Verification failed at: ${label}`);
      return false;
    }
  }
  return true;
};

const printNextSteps = (): void => {
  console.log(
    [
      "",
      "Sync and verification passed. Next steps:",
      "  git push origin main && git push --force-with-lease origin cachemoney/main",
      "  # Fork CI will verify Linux (bwrap) + macOS (seatbelt) and update cachemoney/dist.",
      "  # To cut a pinned version tag:",
      "  npx tsx scripts/release-fork.ts --tag --push --smoke-test",
    ].join("\n"),
  );
};

const main = (): number => {
  try {
    const options = parseSyncArgs(process.argv.slice(2));
    if (!options.checkOnly) {
      const synced = syncBranches(options);
      if (!synced) {
        return 1;
      }
    }
    if (!options.skipVerify) {
      const verified = runVerifyGate();
      if (!verified) {
        return 1;
      }
    }
    printNextSteps();
    return 0;
  } catch (error) {
    console.error(
      `sync-upstream: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
};

process.exitCode = main();
