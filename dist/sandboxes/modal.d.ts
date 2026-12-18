import { I as IsolatedSandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { SandboxCreateParams, Image } from 'modal';

/**
 * Modal isolated sandbox provider — wraps the `modal` SDK into a SandboxProvider.
 *
 * Usage:
 *   import { modal } from "@ai-hero/sandcastle/sandboxes/modal";
 *   await run({ agent: claudeCode("opus"), sandbox: modal() });
 */

/**
 * The options of `modal()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-modal#modaloptions}
 */
interface ModalOptions {
    /** The Modal token id, from `MODAL_TOKEN_ID` or `~/.modal.toml` by default. */
    readonly tokenId?: string;
    /** The Modal token secret, from `MODAL_TOKEN_SECRET` or `~/.modal.toml` by default. */
    readonly tokenSecret?: string;
    /** The Modal environment to create sandboxes in, from `MODAL_ENVIRONMENT` or the profile by default. */
    readonly environment?: string;
    /** The Modal App the sandboxes belong to, `"sandcastle"` by default. */
    readonly appName?: string;
    /** A registry tag or a Modal `Image`, `node:24-bookworm` with Claude Code installed by default. */
    readonly image?: string | Image;
    /** The sandbox's lifetime in milliseconds, one hour by default. */
    readonly timeoutMs?: number;
    /**
     * Other `sandboxes.create()` options of the installed `modal` SDK, passed
     * through to Modal (`cpu`, `memoryMiB`, `regions`, `blockNetwork`, …).
     * Not `env`, which the `env` option sets, nor `timeoutMs`, which the
     * `timeoutMs` option above sets.
     */
    readonly create?: ModalCreateOptions;
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * The installed `modal` SDK's `sandboxes.create()` params, without the ones
 * `modal()` sets itself: `env` (sandbox env has one home, the `env` option)
 * and `timeoutMs` (the `timeoutMs` option).
 */
type ModalCreateOptions = Omit<SandboxCreateParams, "timeoutMs" | "env">;
/**
 * Returns an isolated sandbox provider that runs the agent in a Modal sandbox.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-modal#modal}
 */
declare const modal: (options?: ModalOptions) => IsolatedSandboxProvider;

export { type ModalCreateOptions, type ModalOptions, modal };
