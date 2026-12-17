---
"@ai-hero/sandcastle": patch
---

Sandcastle no longer refuses to run in a repo that is a git submodule whose history git keeps inside its superproject's `.git` directory, as `git submodule add` sets it up (`Refusing to run git on the host: cannot read …/.git/modules/<name>/commondir`). Such a repo works like any other: a worktree is created in its own `.sandcastle/worktrees/`, a merge-to-head lands on its checked-out branch, and a bind-mount sandbox provider mounts the git dir the repo's `.git` file points at, never the superproject's `.git`. Sandcastle never writes to the superproject: after a merge it shows the submodule at a new commit, as it does after a commit you make in the submodule yourself.
