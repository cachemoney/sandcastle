---
"@ai-hero/sandcastle": patch
---

Prevent avoidable reviewer idle timeouts and make them diagnosable and recoverable:

- Add shell/idle-timeout guardrails to the scaffolded implementer and reviewer prompt templates warning agents not to run long silent multi-run test loops or background commands, not to flake-hunt the full suite repeatedly, and not to leave uncommitted edits behind.
- Update the `parallel-planner-with-review` and `sequential-reviewer` templates to resume a reviewer once when it fails with `AgentIdleTimeoutError` and a captured `sessionId`, instead of discarding the review cycle.
- Log `Session captured: <path>` and `Error: <message>` when an agent fails or hits the idle timeout, and classify `Session captured: ...` as `lifecycle-info` in `sandcastle logs`.
