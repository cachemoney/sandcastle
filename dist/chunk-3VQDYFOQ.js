import { createRequire } from 'node:module';

createRequire(import.meta.url);

// src/createSandboxProvider.ts
var createBindMountSandboxProvider = (config) => ({
  tag: "bind-mount",
  name: config.name,
  env: config.env ?? {},
  sandboxHomedir: config.sandboxHomedir,
  create: config.create
});
var createIsolatedSandboxProvider = (config) => ({
  tag: "isolated",
  name: config.name,
  env: config.env ?? {},
  create: config.create
});

export { createBindMountSandboxProvider, createIsolatedSandboxProvider };
//# sourceMappingURL=chunk-3VQDYFOQ.js.map
//# sourceMappingURL=chunk-3VQDYFOQ.js.map