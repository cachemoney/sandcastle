import { I as IsolatedSandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { CreateSandboxFromImageParams, CreateSandboxFromSnapshotParams } from '@daytona/sdk';

/**
 * Daytona isolated sandbox provider.
 *
 * Creates ephemeral Daytona sandboxes via `@daytona/sdk`.
 * Requires `@daytona/sdk` as a peer dependency.
 */

/**
 * The installed `@daytona/sdk`'s params for creating a sandbox, from an image
 * or a snapshot, without `envVars`: sandbox env has one home, the `env`
 * option.
 */
type DaytonaCreateOptions = Omit<CreateSandboxFromImageParams, "envVars"> | Omit<CreateSandboxFromSnapshotParams, "envVars">;
/**
 * The options of `daytona()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-daytona#daytonaoptions}
 */
interface DaytonaOptions {
    /** The Daytona API key, from `DAYTONA_API_KEY` by default. */
    readonly apiKey?: string;
    /** The Daytona API URL, from `DAYTONA_API_URL` by default. */
    readonly apiUrl?: string;
    /** The Daytona target for sandboxes, from `DAYTONA_TARGET` by default. */
    readonly target?: string;
    /**
     * Options passed through to the installed Daytona SDK when creating a
     * sandbox, image-based or snapshot-based. Not `envVars`: the `env` option
     * sets sandbox env.
     */
    readonly create?: DaytonaCreateOptions;
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * Returns an isolated sandbox provider that runs the agent in a Daytona sandbox.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-daytona#daytona}
 */
declare const daytona: (options?: DaytonaOptions) => IsolatedSandboxProvider;

export { type DaytonaCreateOptions, type DaytonaOptions, daytona };
