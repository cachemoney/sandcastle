import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ReleaseOptions } from "./release-fork-core.ts";
import { DIST_BRANCH, PACKAGE_NAME } from "./release-fork-core.ts";
import { runCommand, tryRunCommand } from "./release-fork-smoke.ts";

export interface CheckoutState {
  readonly upstreamVersion: string;
  readonly branch: string;
  readonly fullSha: string;
  readonly shortSha: string;
}

export const fetchRemoteState = (root: string, remote: string): void => {
  tryRunCommand("git", ["fetch", remote, "--tags"], root);
  tryRunCommand(
    "git",
    [
      "fetch",
      remote,
      `refs/heads/${DIST_BRANCH}:refs/remotes/${remote}/${DIST_BRANCH}`,
    ],
    root,
  );
};

const resolveDistParent = (
  root: string,
  remote: string,
): string | undefined => {
  const remoteRef = tryRunCommand(
    "git",
    [
      "rev-parse",
      "--verify",
      "--quiet",
      `refs/remotes/${remote}/${DIST_BRANCH}`,
    ],
    root,
  )?.trim();
  if (remoteRef !== undefined && remoteRef.length > 0) {
    return remoteRef;
  }
  const localRef = tryRunCommand(
    "git",
    ["rev-parse", "--verify", "--quiet", `refs/heads/${DIST_BRANCH}`],
    root,
  )?.trim();
  return localRef !== undefined && localRef.length > 0 ? localRef : undefined;
};

const resolveAuthorEnv = (root: string): Record<string, string> => {
  const name = tryRunCommand("git", ["config", "user.name"], root)?.trim();
  const email = tryRunCommand("git", ["config", "user.email"], root)?.trim();
  if (
    name !== undefined &&
    name.length > 0 &&
    email !== undefined &&
    email.length > 0
  ) {
    return {};
  }
  return {
    GIT_AUTHOR_NAME: process.env["GIT_AUTHOR_NAME"] ?? "release-fork",
    GIT_AUTHOR_EMAIL:
      process.env["GIT_AUTHOR_EMAIL"] ??
      "release-fork@users.noreply.github.com",
    GIT_COMMITTER_NAME: process.env["GIT_COMMITTER_NAME"] ?? "release-fork",
    GIT_COMMITTER_EMAIL:
      process.env["GIT_COMMITTER_EMAIL"] ??
      "release-fork@users.noreply.github.com",
  };
};

export const commitStagedTree = (params: {
  readonly root: string;
  readonly staging: string;
  readonly forkVersion: string;
  readonly checkout: CheckoutState;
  readonly remote: string;
}): string => {
  const indexDir = mkdtempSync(join(tmpdir(), "sandcastle-idx-"));
  const indexFile = join(indexDir, "index");
  const env = { GIT_INDEX_FILE: indexFile };
  try {
    runCommand(
      "git",
      [
        "--git-dir",
        join(params.root, ".git"),
        "--work-tree",
        params.staging,
        "add",
        "--all",
      ],
      { cwd: params.staging, env },
    );
    const tree = runCommand("git", ["write-tree"], {
      cwd: params.root,
      env,
    }).trim();
    const parent = resolveDistParent(params.root, params.remote);
    const message = [
      `chore(dist): ${PACKAGE_NAME}@${params.forkVersion}`,
      "",
      `Source-Branch: ${params.checkout.branch}`,
      `Source-Commit: ${params.checkout.fullSha}`,
      `Upstream-Version: ${params.checkout.upstreamVersion}`,
    ].join("\n");
    const args = [
      "commit-tree",
      tree,
      ...(parent === undefined ? [] : ["-p", parent]),
      "-m",
      message,
    ];
    return runCommand("git", args, {
      cwd: params.root,
      env: resolveAuthorEnv(params.root),
    }).trim();
  } finally {
    rmSync(indexDir, { recursive: true, force: true });
  }
};

const ensureTagUnused = (root: string, tagName: string): void => {
  const existing = tryRunCommand(
    "git",
    ["rev-parse", "--verify", "--quiet", `refs/tags/${tagName}`],
    root,
  )?.trim();
  if (existing !== undefined && existing.length > 0) {
    throw new Error(`Tag ${tagName} already exists at ${existing}.`);
  }
};

export interface PublishRefsParams {
  readonly root: string;
  readonly options: ReleaseOptions;
  readonly commitSha: string;
  readonly forkVersion: string;
}

export const publishRefs = (params: PublishRefsParams): string => {
  const { root, options, commitSha, forkVersion } = params;
  const tagName = `v${forkVersion}`;
  if (options.tag) {
    ensureTagUnused(root, tagName);
  }
  runCommand("git", ["update-ref", `refs/heads/${DIST_BRANCH}`, commitSha], {
    cwd: root,
  });
  if (options.tag) {
    runCommand(
      "git",
      [
        "tag",
        "-a",
        tagName,
        commitSha,
        "-m",
        `Release ${PACKAGE_NAME}@${forkVersion}`,
      ],
      { cwd: root },
    );
  }
  if (options.push) {
    runCommand(
      "git",
      [
        "push",
        options.remote,
        `refs/heads/${DIST_BRANCH}:refs/heads/${DIST_BRANCH}`,
      ],
      { cwd: root },
    );
    if (options.tag) {
      runCommand("git", ["push", options.remote, `refs/tags/${tagName}`], {
        cwd: root,
      });
    }
  }
  const refTarget = options.tag ? tagName : DIST_BRANCH;
  return [
    `${options.push ? "Pushed" : "Updated local"} ${DIST_BRANCH} (${commitSha.slice(0, 7)}) as ${forkVersion}${options.tag ? ` (tag ${tagName})` : ""}.`,
    "Install in a host repo with:",
    `  npm install github:cachemoney/sandcastle#${refTarget}`,
  ].join("\n");
};
