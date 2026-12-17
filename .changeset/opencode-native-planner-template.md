---
"@ai-hero/sandcastle": minor
---

`sandcastle init --template parallel-planner-with-review-opencode` scaffolds the parallel planner with review, run with OpenCode in a native sandbox: `bwrap()` on Linux and WSL2, `seatbelt()` on macOS. It fills its four roles (planner, implementer, reviewer, merger) from `--model`, through a `{{MODEL}}` template argument. It passes your `opencode.json` in as agent config rather than mounting your home, gives the sandboxes an npm cache of their own, and asks each configured model to answer once before any work starts, since a provider can retire a model without removing it from its list.

The template names its agent, its sandbox and its issue tracker itself, and `init` can't rewrite it for other choices. It refuses any other `--agent`, a `--sandbox` other than `bwrap` or `seatbelt`, and an issue tracker other than GitHub Issues, naming what the template takes.
