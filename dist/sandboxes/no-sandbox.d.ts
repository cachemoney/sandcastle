import { N as NoSandboxProvider } from '../SandboxProvider-BsdIun7E.js';

/**
 * No-sandbox provider — runs the agent directly on the host with no container isolation.
 *
 * Usage:
 *   import { noSandbox } from "sandcastle/sandboxes/no-sandbox";
 *   await interactive({ agent: claudeCode("opus"), sandbox: noSandbox() });
 *
 * Accepted by `run()`, `interactive()`, and `createSandbox()`. Skips
 * container isolation entirely — the agent executes on the host. Does not
 * pass `--dangerously-skip-permissions` to the agent — the user manages
 * permissions themselves.
 */

/**
 * The options of `noSandbox()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-no-sandbox#nosandboxoptions}
 */
interface NoSandboxOptions {
    /** Environment variables for the agent, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * Returns a no-sandbox provider, which runs the agent directly on the host.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-no-sandbox#nosandbox}
 */
declare const noSandbox: (options?: NoSandboxOptions) => NoSandboxProvider;

export { type NoSandboxOptions, noSandbox };
