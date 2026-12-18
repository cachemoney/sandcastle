---
"@ai-hero/sandcastle": minor
---

A host repo that contains submodules now gets each one checked out into every worktree Sandcastle makes for it. `git worktree add` gives a worktree each submodule's entry and an empty directory. Sandcastle now gives the worktree a git worktree of each submodule's own git dir, at the commit the repo pins there, for every submodule the repo has checked out. It shares the submodule's history with the repo's own checkout and changes nothing there, and `git submodule update` in the worktree skips it. A reused worktree moves a clean submodule worktree back to the pinned commit and leaves a dirty one alone, a submodule the repo doesn't have checked out is left to the agent, and the git files of each submodule checkout are mounted read-only as the repo's own are. When the worktree is removed, its submodule worktrees go with it, and commits that only one of them held are kept on a branch of the submodule.

To mark the skip, Sandcastle enables `extensions.worktreeConfig` in the repo's git config.

`git submodule update` on the checkout now fails inside a sandbox, whatever the branch strategy: git rewrites the submodule's git config each time it runs, and that file is read-only there. On the host it works as before. Inside a sandbox, move a submodule's checkout with git inside the submodule, such as `git -C <path> checkout --detach <commit>`; the prompts of the `parallel-planner-with-review-opencode` template say so, and how to land work in a submodule.
