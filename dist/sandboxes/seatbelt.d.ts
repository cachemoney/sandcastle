import { B as BindMountSandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { M as MountConfig } from '../MountConfig-BrvgJmBS.js';

/**
 * Seatbelt sandbox provider — a native sandbox provider for macOS.
 *
 * Usage:
 *   import { seatbelt } from "@ai-hero/sandcastle/sandboxes/seatbelt";
 *   await run({ agent: claudeCode("opus"), sandbox: seatbelt() });
 *
 * Each `exec` runs under the system `sandbox-exec` with a deny-by-default
 * profile: the system toolchain read-only, the worktree and git dirs
 * read/write at their host paths, a private home and temp dir, the host
 * network, and only the env vars Sandcastle passes in. No image, no daemon.
 */

/**
 * The options of `seatbelt()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-seatbelt#seatbeltoptions}
 */
interface SeatbeltOptions {
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
    /** Extra host paths to make visible in the sandbox, each at its own host path. */
    readonly mounts?: readonly MountConfig[];
    /** Whether the sandbox shares the host's network (`"host"`, the default) or gets no IP traffic at all (`"none"`). */
    readonly network?: "host" | "none";
    /** Extra Mach services the sandbox may register or look up, a trailing `*` making a prefix. */
    readonly machServices?: {
        readonly register?: readonly string[];
        readonly lookup?: readonly string[];
    };
    /** Whether the sandbox may use FSEvents, which folder watching needs, at the cost of seeing file names outside its readable paths. */
    readonly fsevents?: boolean;
}
/**
 * Returns a native sandbox provider that runs each `exec` under macOS's `sandbox-exec`, on macOS 14 or later.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-seatbelt#seatbelt}
 */
declare const seatbelt: (options?: SeatbeltOptions) => BindMountSandboxProvider;

export { type SeatbeltOptions, seatbelt };
