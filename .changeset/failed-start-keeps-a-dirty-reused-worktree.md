---
"@ai-hero/sandcastle": patch
---

`createSandbox()` no longer removes a worktree that has uncommitted changes when the sandbox then fails to start. The worktree may be one an earlier run left for reuse, with work in it, so only a clean one is removed. And when `createWorktree()` can't remove its worktree, `close()` now returns its path as `preservedWorktreePath`, where it reported the worktree removed.
