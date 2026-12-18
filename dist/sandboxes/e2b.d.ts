import { SandboxOpts } from 'e2b';
import { I as IsolatedSandboxProvider } from '../SandboxProvider-BsdIun7E.js';

/**
 * E2B isolated sandbox provider — wraps the `e2b` SDK into a SandboxProvider.
 */

/**
 * The options of `e2b()`, which include the E2B SDK's `Sandbox.create()` options except `envs` and `lifecycle`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-e2b#e2boptions}
 */
interface E2BOptions extends Omit<SandboxOpts, "envs" | "lifecycle"> {
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * Returns an isolated sandbox provider that runs the agent in an E2B sandbox.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-e2b#e2b}
 */
declare const e2b: (options?: E2BOptions) => IsolatedSandboxProvider;

export { type E2BOptions, e2b };
