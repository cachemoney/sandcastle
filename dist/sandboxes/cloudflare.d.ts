import { I as IsolatedSandboxProvider } from '../SandboxProvider-BsdIun7E.js';

/**
 * Cloudflare Sandboxes isolated sandbox provider. It talks over HTTP to the
 * Sandcastle bridge, a Worker you deploy once to your Cloudflare account
 * (`cloudflare-bridge/` in the Sandcastle repo), which runs each sandbox as a
 * Durable Object and its Container.
 *
 * Usage:
 *   import { cloudflare } from "@ai-hero/sandcastle/sandboxes/cloudflare";
 *   await run({ agent: claudeCode("claude-opus-5"), sandbox: cloudflare() });
 */

/**
 * The options of `cloudflare()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-cloudflare#cloudflareoptions}
 */
interface CloudflareOptions {
    /** The bridge Worker's URL, from `CLOUDFLARE_SANDBOX_URL` by default. */
    readonly url?: string;
    /** The bridge's bearer token, from `CLOUDFLARE_SANDBOX_TOKEN` by default. */
    readonly token?: string;
    /** The Container instance type, `standard-1` by default. */
    readonly instance?: "lite" | "basic" | "standard-1" | "standard-2" | "standard-3" | "standard-4";
    /** How long the sandbox lives with no request before Cloudflare stops it, 10 minutes by default and at most 6 hours. */
    readonly inactivityTimeoutMs?: number;
    /** Environment variables injected by this provider. Merged at launch time with env resolver and agent provider env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * Returns an isolated sandbox provider that runs each sandbox as a Cloudflare Sandbox, through the Sandcastle bridge Worker.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-cloudflare#cloudflare}
 */
declare const cloudflare: (options?: CloudflareOptions) => IsolatedSandboxProvider;

export { type CloudflareOptions, cloudflare };
