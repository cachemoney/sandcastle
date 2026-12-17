---
"@ai-hero/sandcastle": patch
---

`sandcastle init` gives the scaffolded install hook five minutes: the `parallel-planner-with-review` template writes its hook as `{ command: "npm install", timeoutMs: 300_000 }`, and init keeps the timeout while it writes in your package manager's install command. With npm, that command is now `npm install --no-audit --no-fund`: the audit and the funding notice both go to the registry, and neither is for the agent to read. The `.env.example` init writes for GitHub Issues gains `GH_REPO`, filled in from the repo's `origin` remote: with it, `gh` in the sandbox takes the repository from that variable instead of from the git remote. The default of `timeouts.copyToWorktreeMs` rises from 60 seconds to 3 minutes. Copying a large `node_modules` into a worktree takes that long on a slow disk, and a timeout only matters when it is hit.
