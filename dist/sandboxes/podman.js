import { createRequire } from 'node:module';
import { checkedRunArgs, PODMAN_OWNED_RUN_FLAGS, runWatchedContainer, engineExec, inspectImage, engineNotInstalled } from '../chunk-MWQMFC2E.js';
import '../chunk-TLX7AORR.js';
import { resolveUserMounts, processFileMountParents, formatVolumeMount, defaultImageName } from '../chunk-SDHB53HT.js';
export { defaultImageName } from '../chunk-SDHB53HT.js';
import '../chunk-Z26UMIFH.js';
import { registerShutdown } from '../chunk-EXYXBRCX.js';
import '../chunk-ZCTHPWMG.js';
import '../chunk-ZFRZMFKI.js';
import '../chunk-OFI4RFBL.js';
import { createBindMountSandboxProvider } from '../chunk-3VQDYFOQ.js';
import '../chunk-6NQPCXSG.js';
import { execFile, execFileSync, spawn } from 'child_process';
import { randomUUID } from 'crypto';

createRequire(import.meta.url);
var podman = (options) => {
  const runArgs = checkedRunArgs("podman", options, PODMAN_OWNED_RUN_FLAGS);
  const configuredImageName = options?.imageName;
  const selinuxLabel = options?.selinuxLabel ?? "z";
  const userns = options?.userns ?? "keep-id";
  const containerUid = options?.containerUid ?? 1e3;
  const containerGid = options?.containerGid ?? 1e3;
  const sandboxHomedir = "/home/agent";
  const userMounts = options?.mounts ? resolveUserMounts(options.mounts, sandboxHomedir) : [];
  const parentDirsToCreate = processFileMountParents(
    userMounts,
    sandboxHomedir
  );
  return createBindMountSandboxProvider({
    name: "podman",
    env: options?.env,
    sandboxHomedir,
    create: async (createOptions) => {
      const containerName = `sandcastle-${randomUUID()}`;
      const worktreePath = createOptions.mounts.find(
        (m) => m.hostPath === createOptions.worktreePath
      )?.sandboxPath ?? "/home/agent/workspace";
      const allMounts = [...createOptions.mounts, ...userMounts];
      const volumeMounts = allMounts.map(
        (m) => formatVolumeMount(m, selinuxLabel)
      );
      const imageName = configuredImageName ?? defaultImageName(createOptions.hostRepoPath);
      if (process.platform === "darwin" || process.platform === "win32") {
        await checkPodmanMachine();
      }
      await checkImageExists(imageName);
      const volumeArgs = volumeMounts.flatMap((v) => ["-v", v]);
      const usernsArgs = userns === false ? [] : [`--userns=keep-id:uid=${containerUid},gid=${containerGid}`];
      const userArgs = ["--user", `${containerUid}:${containerGid}`];
      const network = options?.network;
      const networks = network === void 0 || network === "" ? [] : [network].flat();
      const networkArgs = networks.flatMap((n) => ["--network", n]);
      const groupArgs = (options?.groups ?? []).flatMap((g) => [
        "--group-add",
        String(g)
      ]);
      const capDropArgs = (options?.capDrop ?? []).flatMap((cap) => [
        "--cap-drop",
        cap
      ]);
      const deviceArgs = (options?.devices ?? []).flatMap((d) => [
        "--device",
        d
      ]);
      const cpusArgs = options?.cpus === void 0 ? [] : ["--cpus", String(options.cpus)];
      const memoryArgs = options?.memory === void 0 ? [] : ["--memory", options.memory, "--memory-swap", options.memory];
      const pidsLimitArgs = options?.pidsLimit === void 0 ? [] : ["--pids-limit", String(options.pidsLimit)];
      const watcher = await runWatchedContainer({
        engine: "podman",
        name: containerName,
        env: { ...createOptions.env, HOME: "/home/agent" },
        args: (envArgs) => [
          ...userArgs,
          ...usernsArgs,
          ...networkArgs,
          ...groupArgs,
          ...capDropArgs,
          ...deviceArgs,
          ...cpusArgs,
          ...memoryArgs,
          ...pidsLimitArgs,
          "-w",
          worktreePath,
          ...envArgs,
          ...volumeArgs,
          "--entrypoint",
          "sleep",
          ...runArgs,
          imageName,
          "infinity"
        ]
      });
      try {
        for (const dir of parentDirsToCreate) {
          await new Promise((resolve, reject) => {
            execFile(
              "podman",
              [
                "exec",
                "--user",
                "0:0",
                containerName,
                "sh",
                "-c",
                `mkdir -p "$1" && chown "$2" "$1"`,
                "sh",
                dir,
                `${containerUid}:${containerGid}`
              ],
              (error) => {
                if (error) {
                  reject(
                    new Error(
                      `Failed to create parent directory '${dir}' in container: ${error.message}`
                    )
                  );
                } else {
                  resolve();
                }
              }
            );
          });
        }
      } catch (error) {
        watcher.removeNow();
        throw error;
      }
      const removeArgs = ["rm", "-f", "--time", "0", containerName];
      const removeContainerSync = () => {
        try {
          execFileSync("podman", removeArgs, {
            stdio: "ignore",
            timeout: 5e3
          });
        } catch {
          try {
            const detachedRemove = spawn("podman", removeArgs, {
              detached: true,
              windowsHide: true,
              stdio: "ignore"
            });
            detachedRemove.on("error", () => {
            });
            detachedRemove.unref();
          } catch {
          }
        }
      };
      const unregisterShutdown = registerShutdown(removeContainerSync);
      const handle = {
        worktreePath,
        sandboxId: containerName,
        exec: engineExec({
          engine: "podman",
          containerName,
          maxOutputTailChars: options?.maxOutputTailChars
        }),
        interactiveExec: async (args, opts) => new Promise((resolve, reject) => {
          const podmanArgs = ["exec"];
          if ("isTTY" in opts.stdin && opts.stdin.isTTY === true) {
            podmanArgs.push("-it");
          } else {
            podmanArgs.push("-i");
          }
          if (opts.cwd !== void 0 && opts.cwd !== "") {
            podmanArgs.push("-w", opts.cwd);
          }
          podmanArgs.push(containerName, ...args);
          const proc = spawn("podman", podmanArgs, {
            stdio: [opts.stdin, opts.stdout, opts.stderr]
          });
          proc.on("error", (error) => {
            reject(new Error(`podman exec failed: ${error.message}`));
          });
          proc.on("close", (code) => {
            resolve({ exitCode: code ?? 1 });
          });
        }),
        copyFileIn: async (hostPath, sandboxPath) => new Promise((resolve, reject) => {
          execFile(
            "podman",
            ["cp", hostPath, `${containerName}:${sandboxPath}`],
            (error) => {
              if (error) {
                reject(new Error(`podman cp (in) failed: ${error.message}`));
              } else {
                resolve();
              }
            }
          );
        }),
        copyFileOut: async (sandboxPath, hostPath) => new Promise((resolve, reject) => {
          execFile(
            "podman",
            ["cp", `${containerName}:${sandboxPath}`, hostPath],
            (error) => {
              if (error) {
                reject(new Error(`podman cp (out) failed: ${error.message}`));
              } else {
                resolve();
              }
            }
          );
        }),
        close: async () => {
          unregisterShutdown();
          await new Promise((resolve, reject) => {
            execFile(
              "podman",
              ["rm", "-f", "--time", "0", containerName],
              (error) => {
                if (error) {
                  watcher.removeNow();
                  reject(new Error(`podman rm failed: ${error.message}`));
                } else {
                  watcher.release();
                  resolve();
                }
              }
            );
          });
        }
      };
      return handle;
    }
  });
};
var checkImageExists = async (imageName) => {
  await inspectImage({
    engine: "podman",
    imageName,
    format: "{{.Id}}",
    notBuilt: `Image '${imageName}' not found locally. Build it first with 'podman build -t ${imageName} .'`
  });
};
var podmanMachineError = () => new Error(
  "Podman Machine is not running. Run 'podman machine init && podman machine start' first."
);
var checkPodmanMachine = async () => new Promise((resolve, reject) => {
  execFile(
    "podman",
    ["machine", "list", "--format", "json"],
    (error, stdout) => {
      if (error) {
        reject(engineNotInstalled("podman", error) ?? podmanMachineError());
        return;
      }
      try {
        const machines = JSON.parse(stdout);
        if (Array.isArray(machines) && machines.some((m) => isRunningMachine(m))) {
          resolve();
        } else {
          reject(podmanMachineError());
        }
      } catch {
        reject(podmanMachineError());
      }
    }
  );
});
var isRunningMachine = (machine) => typeof machine === "object" && machine !== null && "Running" in machine && machine.Running === true;

export { podman };
//# sourceMappingURL=podman.js.map
//# sourceMappingURL=podman.js.map