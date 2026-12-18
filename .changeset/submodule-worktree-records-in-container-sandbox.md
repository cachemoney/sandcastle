---
"@ai-hero/sandcastle": patch
---

Submodule worktree records in `.git/modules/<path>/worktrees/<name>/gitdir` are now rewritten inside `docker()` and `podman()` sandboxes alongside the host repo's own worktree records, so `git worktree prune` and `git worktree repair` inside a submodule no longer see host paths or prune sibling submodule worktree records.
