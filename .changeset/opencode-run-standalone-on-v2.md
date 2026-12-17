---
"@ai-hero/sandcastle": patch
---

`opencode()` now adds `--standalone` to `opencode run` when the sandbox's OpenCode is v2, so each run uses a private server instead of the background service. A native sandbox provider shares the host's network, and that service's port can already belong to the host's OpenCode, which failed every iteration with `Managed service port … already in use`. v1 has no such flag and its command is unchanged. The version is read with `opencode --version` once per sandbox, and the session commands share that reading. An agent provider can now do the same through an optional `prepareSandbox()` member, which Sandcastle calls before an iteration and which hands the sandbox to `buildPrintCommand()` as `sandbox`.
