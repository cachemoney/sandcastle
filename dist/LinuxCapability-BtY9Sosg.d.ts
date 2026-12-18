/**
 * Shared mount utilities for Docker and Podman sandbox providers.
 *
 * Handles host/sandbox path resolution, tilde expansion, user mount
 * validation, image naming, and Windows path normalization.
 */

/**
 * SELinux volume label suffix applied to bind mounts.
 *
 * - `"z"` — shared label. No-op on non-SELinux systems.
 * - `"Z"` — private label; only this container can access the mount.
 * - `false` — disable labeling entirely.
 */
type SelinuxLabel = "z" | "Z" | false;
/**
 * Returns the default image name for a repo directory, `sandcastle:<dir-name>`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-docker#defaultimagename}
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-podman#defaultimagename}
 */
declare const defaultImageName: (repoDir: string) => string;

/**
 * A Linux capability name without its `CAP_` prefix, or `"ALL"`, as `--cap-drop` accepts it.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-docker#linuxcapability}
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-podman#linuxcapability}
 */
type LinuxCapability = "ALL" | "AUDIT_CONTROL" | "AUDIT_READ" | "AUDIT_WRITE" | "BLOCK_SUSPEND" | "BPF" | "CHECKPOINT_RESTORE" | "CHOWN" | "DAC_OVERRIDE" | "DAC_READ_SEARCH" | "FOWNER" | "FSETID" | "IPC_LOCK" | "IPC_OWNER" | "KILL" | "LEASE" | "LINUX_IMMUTABLE" | "MAC_ADMIN" | "MAC_OVERRIDE" | "MKNOD" | "NET_ADMIN" | "NET_BIND_SERVICE" | "NET_BROADCAST" | "NET_RAW" | "PERFMON" | "SETFCAP" | "SETGID" | "SETPCAP" | "SETUID" | "SYS_ADMIN" | "SYS_BOOT" | "SYS_CHROOT" | "SYS_MODULE" | "SYS_NICE" | "SYS_PACCT" | "SYS_PTRACE" | "SYS_RAWIO" | "SYS_RESOURCE" | "SYS_TIME" | "SYS_TTY_CONFIG" | "SYSLOG" | "WAKE_ALARM";

export { type LinuxCapability as L, type SelinuxLabel as S, defaultImageName as d };
