import { createRequire } from 'node:module';
import { engineExec, inspectImage, checkedRunArgs, DOCKER_OWNED_RUN_FLAGS, runWatchedContainer } from './chunk-MWQMFC2E.js';
import { resolveUserMounts, processFileMountParents, defaultImageName, formatVolumeMount } from './chunk-SDHB53HT.js';
import { registerShutdown } from './chunk-EXYXBRCX.js';
import { ImageNotFoundError, DockerError } from './chunk-ZCTHPWMG.js';
import { Effect_exports } from './chunk-ZFRZMFKI.js';
import { createBindMountSandboxProvider } from './chunk-3VQDYFOQ.js';
import { execFile, execFileSync, spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { resolve } from 'path';

createRequire(import.meta.url);
var dockerExec = (args, env) => Effect_exports.async((resume) => {
  execFile(
    "docker",
    args,
    { maxBuffer: 10 * 1024 * 1024, ...{}  },
    (error, stdout, stderr) => {
      if (error) {
        resume(
          Effect_exports.fail(
            new DockerError({
              message: `docker ${args[0]} failed: ${stderr || error.message}`
            })
          )
        );
      } else {
        resume(Effect_exports.succeed(stdout));
      }
    }
  );
});
var buildImage = (imageName, dockerfileDir, options) => Effect_exports.gen(function* () {
  const buildArgFlags = Object.entries(options?.buildArgs ?? {}).flatMap(
    ([k, v]) => ["--build-arg", `${k}=${v}`]
  );
  const dockerfile = options?.dockerfile;
  const buildContext = dockerfile !== void 0 && dockerfile !== "" ? ["-f", resolve(dockerfile), process.cwd()] : [resolve(dockerfileDir)];
  yield* dockerExec([
    "build",
    "-t",
    imageName,
    ...buildArgFlags,
    ...buildContext
  ]);
});
var dockerRunArgs = (options) => checkedRunArgs("docker", options, DOCKER_OWNED_RUN_FLAGS);
var repeatFlag = (flag, values) => (values ?? []).flatMap((value) => [flag, String(value)]);
var optionalFlag = (flag, value) => value !== void 0 && value !== "" ? [flag, value] : [];
var runFlags = (options) => {
  const selinuxLabel = options?.selinuxLabel ?? "z";
  const network = options?.network;
  const networks = network === void 0 || network === "" ? [] : [network].flat();
  return [
    ...repeatFlag(
      "-v",
      (options?.volumeMounts ?? []).map(
        (mount) => formatVolumeMount(mount, selinuxLabel)
      )
    ),
    ...optionalFlag("-w", options?.workdir),
    ...optionalFlag("--user", options?.user),
    ...repeatFlag("--network", networks),
    ...repeatFlag("--group-add", options?.groups),
    ...repeatFlag("--cap-drop", options?.capDrop),
    ...repeatFlag("--device", options?.devices),
    ...options?.cpus === void 0 ? [] : ["--cpus", String(options.cpus)],
    ...options?.memory === void 0 ? [] : ["--memory", options.memory, "--memory-swap", options.memory],
    ...options?.pidsLimit === void 0 ? [] : ["--pids-limit", String(options.pidsLimit)],
    ...options?.runArgs ?? []
  ];
};
var startContainer = (containerName, imageName, env, options) => Effect_exports.gen(function* () {
  const existing = yield* dockerExec([
    "ps",
    "-a",
    "--filter",
    `name=^${containerName}$`,
    "--format",
    "{{.Names}}"
  ]);
  if (existing.trim() === containerName) {
    return yield* new DockerError({
      message: `Container '${containerName}' already exists. Run cleanup first.`
    });
  }
  return yield* Effect_exports.tryPromise({
    try: () => runWatchedContainer({
      engine: "docker",
      name: containerName,
      env,
      args: (envFlags) => [...envFlags, ...runFlags(options), imageName]
    }),
    catch: (error) => new DockerError({
      message: error instanceof Error ? error.message : String(error)
    })
  });
});
var removeContainer = (containerName) => Effect_exports.gen(function* () {
  yield* Effect_exports.ignore(dockerExec(["stop", containerName]));
  yield* dockerExec(["rm", "-f", containerName]);
});
var removeImage = (imageName) => dockerExec(["rmi", imageName]).pipe(
  Effect_exports.asVoid,
  Effect_exports.catchTag(
    "DockerError",
    (error) => error.message.includes("No such image") ? Effect_exports.fail(
      new ImageNotFoundError({
        message: `Docker image '${imageName}' does not exist, so there is nothing to remove.`
      })
    ) : Effect_exports.fail(error)
  )
);

// src/sandboxes/docker.ts
var docker = (options) => {
  const runArgs = dockerRunArgs(options);
  const configuredImageName = options?.imageName;
  const selinuxLabel = options?.selinuxLabel ?? "z";
  const sandboxHomedir = "/home/agent";
  const userMounts = options?.mounts ? resolveUserMounts(options.mounts, sandboxHomedir) : [];
  const parentDirsToCreate = processFileMountParents(
    userMounts,
    sandboxHomedir
  );
  return createBindMountSandboxProvider({
    name: "docker",
    env: options?.env,
    sandboxHomedir,
    create: async (createOptions) => {
      const containerName = `sandcastle-${randomUUID()}`;
      const worktreePath = createOptions.mounts.find(
        (m) => m.hostPath === createOptions.worktreePath
      )?.sandboxPath ?? "/home/agent/workspace";
      const allMounts = [...createOptions.mounts, ...userMounts];
      const volumeMounts = allMounts.map((m) => ({
        hostPath: m.hostPath,
        sandboxPath: m.sandboxPath,
        readonly: m.readonly
      }));
      const imageName = configuredImageName ?? defaultImageName(createOptions.hostRepoPath);
      const containerUid = options?.containerUid ?? process.getuid?.() ?? 1e3;
      const containerGid = options?.containerGid ?? process.getgid?.() ?? 1e3;
      await checkImageUid(imageName, containerUid);
      const watcher = await Effect_exports.runPromise(
        startContainer(
          containerName,
          imageName,
          {
            ...createOptions.env,
            HOME: "/home/agent"
          },
          {
            volumeMounts,
            workdir: worktreePath,
            user: `${containerUid}:${containerGid}`,
            network: options?.network,
            groups: options?.groups,
            capDrop: options?.capDrop,
            devices: options?.devices,
            cpus: options?.cpus,
            memory: options?.memory,
            pidsLimit: options?.pidsLimit,
            selinuxLabel,
            runArgs
          }
        )
      );
      try {
        for (const dir of parentDirsToCreate) {
          await new Promise((resolve2, reject) => {
            execFile(
              "docker",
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
                  resolve2();
                }
              }
            );
          });
        }
      } catch (error) {
        watcher.removeNow();
        throw error;
      }
      const removeContainerSync = () => {
        try {
          execFileSync("docker", ["rm", "-f", containerName], {
            stdio: "ignore"
          });
        } catch {
        }
      };
      const unregisterShutdown = registerShutdown(removeContainerSync);
      const handle = {
        worktreePath,
        sandboxId: containerName,
        exec: engineExec({
          engine: "docker",
          containerName,
          maxOutputTailChars: options?.maxOutputTailChars
        }),
        interactiveExec: async (args, opts) => new Promise((resolve2, reject) => {
          const dockerArgs = ["exec"];
          if ("isTTY" in opts.stdin && opts.stdin.isTTY === true) {
            dockerArgs.push("-it");
          } else {
            dockerArgs.push("-i");
          }
          if (opts.cwd !== void 0 && opts.cwd !== "") {
            dockerArgs.push("-w", opts.cwd);
          }
          dockerArgs.push(containerName, ...args);
          const proc = spawn("docker", dockerArgs, {
            stdio: [opts.stdin, opts.stdout, opts.stderr]
          });
          proc.on("error", (error) => {
            reject(new Error(`docker exec failed: ${error.message}`));
          });
          proc.on("close", (code) => {
            resolve2({ exitCode: code ?? 1 });
          });
        }),
        copyFileIn: async (hostPath, sandboxPath) => new Promise((resolve2, reject) => {
          execFile(
            "docker",
            ["cp", hostPath, `${containerName}:${sandboxPath}`],
            (error) => {
              if (error) {
                reject(new Error(`docker cp (in) failed: ${error.message}`));
              } else {
                resolve2();
              }
            }
          );
        }),
        copyFileOut: async (sandboxPath, hostPath) => new Promise((resolve2, reject) => {
          execFile(
            "docker",
            ["cp", `${containerName}:${sandboxPath}`, hostPath],
            (error) => {
              if (error) {
                reject(new Error(`docker cp (out) failed: ${error.message}`));
              } else {
                resolve2();
              }
            }
          );
        }),
        close: async () => {
          unregisterShutdown();
          try {
            await Effect_exports.runPromise(removeContainer(containerName));
            watcher.release();
          } catch {
            watcher.removeNow();
          }
        }
      };
      return handle;
    }
  });
};
var checkImageUid = async (imageName, expectedUid) => {
  const stdout = await inspectImage({
    engine: "docker",
    imageName,
    format: "{{.Config.User}}",
    notBuilt: `Image '${imageName}' not found locally. Build it first with 'sandcastle docker build-image'.`
  });
  const imageUid = Number.parseInt(stdout.trim().split(":")[0] ?? "", 10);
  if (Number.isNaN(imageUid) || imageUid === expectedUid) {
    return;
  }
  throw new Error(
    `UID mismatch: image '${imageName}' was built with UID ${imageUid}, but the expected UID is ${expectedUid}. Rebuild the image with 'sandcastle docker build-image', or pass containerUid: ${imageUid} to docker() to match the image.`
  );
};

export { buildImage, docker, removeImage };
//# sourceMappingURL=chunk-566XCK3U.js.map
//# sourceMappingURL=chunk-566XCK3U.js.map