import { S as SandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { S as SelinuxLabel, L as LinuxCapability } from '../LinuxCapability-BtY9Sosg.js';
export { d as defaultImageName } from '../LinuxCapability-BtY9Sosg.js';
import { M as MountConfig } from '../MountConfig-BrvgJmBS.js';

/**
 * Docker sandbox provider — wraps DockerLifecycle into a SandboxProvider.
 *
 * Usage:
 *   import { docker } from "sandcastle/sandboxes/docker";
 *   await run({ agent: claudeCode("opus"), sandbox: docker() });
 */

/**
 * The options of `docker()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-docker#dockeroptions}
 */
interface DockerOptions {
    /** The image each container starts from, `defaultImageName()` by default. */
    readonly imageName?: string;
    /** The UID of the image's `agent` user, which must match the UID the image was built with. */
    readonly containerUid?: number;
    /** The GID of the image's `agent` user, which must match the GID the image was built with. */
    readonly containerGid?: number;
    /** The SELinux label on every bind mount, `"z"` by default. */
    readonly selinuxLabel?: SelinuxLabel;
    /** Extra host paths to bind-mount into the sandbox. */
    readonly mounts?: readonly MountConfig[];
    /** Environment variables for the sandbox, merged at launch with the agent provider's env. */
    readonly env?: Record<string, string>;
    /** The Docker network or networks to attach the container to. */
    readonly network?: string | readonly string[];
    /** Supplementary groups for the container user, by name or GID, via `--group-add`. */
    readonly groups?: readonly (string | number)[];
    /** Linux capabilities to drop from the container, via `--cap-drop`. */
    readonly capDrop?: readonly LinuxCapability[];
    /** Host devices to expose to the container, via `--device`. */
    readonly devices?: readonly string[];
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
    /** The CPUs the container may use, via `--cpus`. */
    readonly cpus?: number;
    /** The container's memory cap with no swap, via `--memory` and `--memory-swap`. */
    readonly memory?: string;
    /** The most processes the container may run, via `--pids-limit`. */
    readonly pidsLimit?: number;
    /**
     * Extra `docker run` flags, for the ones Sandcastle has no option for.
     * They go after Sandcastle's own flags and before the image, as is:
     *
     * - `["--security-opt", "no-new-privileges"]` → no process can gain privileges (setuid, file capabilities)
     * - `["--init"]` → an init process as PID 1, which reaps zombies and forwards signals
     *
     * A flag Sandcastle sets itself, or has an option for (`-e`, `-v`,
     * `--user`, `--network`, `--name`, `-d`…), throws when `docker()` is
     * called, naming the option to use instead. Every other flag is passed
     * through unchecked, including ones that weaken the container, such as
     * `--privileged`.
     */
    readonly runArgs?: readonly string[];
}
/**
 * Returns a bind-mount sandbox provider that runs the agent in a Docker container.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-docker#docker}
 */
declare const docker: (options?: DockerOptions) => SandboxProvider;

export { type DockerOptions, LinuxCapability, docker };
