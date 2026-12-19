---
"@ai-hero/sandcastle": patch
---

Sandcastle now works inside git submodules (and `--separate-git-dir` checkouts). Host git pinning accepts a non-managed repo whose `.git` pointer file leads to a standalone git directory (with no `commondir`, or with `commondir` resolving back to itself after control-file protection writes `./`), while keeping managed worktree validation under `.sandcastle/worktrees/` strict. Bind-mount resolution resolves relative `gitdir:` paths against the `.git` file's directory and mounts only the submodule's git directory instead of walking two levels up into the superproject's `.git/modules`. Control-file protection and Windows mount patching also cover standalone git directories in `head` mode as well as worktree mode.
