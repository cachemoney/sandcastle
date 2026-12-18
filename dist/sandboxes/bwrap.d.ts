import { B as BindMountSandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { M as MountConfig } from '../MountConfig-BrvgJmBS.js';

/**
 * Bubblewrap sandbox provider — a native sandbox provider for Linux and WSL2.
 *
 * Usage:
 *   import { bwrap } from "@ai-hero/sandcastle/sandboxes/bwrap";
 *   await run({ agent: claudeCode("opus"), sandbox: bwrap() });
 *
 * Each `exec` runs in a fresh Bubblewrap sandbox: the host's system dirs
 * read-only, the worktree and git dirs at their host paths, a private home at
 * `/home/agent` and a private `/tmp`, its own PID namespace, the host network,
 * and only the env vars Sandcastle passes in. No image, no daemon.
 */

/**
 * The options of `bwrap()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-bwrap#bwrapoptions}
 */
interface BwrapOptions {
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
    /** Extra host paths to make visible in the sandbox, each at its own host path. */
    readonly mounts?: readonly MountConfig[];
}
/**
 * Returns a native sandbox provider that runs each `exec` under Bubblewrap, on Linux and WSL2.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-bwrap#bwrap}
 */
declare const bwrap: (options?: BwrapOptions) => BindMountSandboxProvider;

export { type BwrapOptions, bwrap };
