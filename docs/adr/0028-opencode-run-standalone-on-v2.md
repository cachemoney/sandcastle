# `opencode run` runs standalone on OpenCode v2

[ADR 0022](https://github.com/mattpocock/sandcastle-decisions/issues/22) gives OpenCode v2's session commands `--standalone`, because a **native sandbox provider** shares the **host**'s network and the background service's port can already belong to the **host**'s OpenCode (#1694). `opencode run` had no such flag, so the same collision failed every **iteration** of a run in a **native sandbox** whenever the **host**'s OpenCode service was up. The fix lived outside Sandcastle: a `bin/opencode` shim first on `PATH`, prepending `--standalone` to every call.

`opencode()` now reads `opencode --version` in the **sandbox** and adds `--standalone` to `opencode run` when the major version is 2 or later. v1 has no such flag and its command is unchanged. There is no option: ADR 0022's reason holds for every command, not only for the two that move a session, and a flag the **agent**'s run depends on should not be left to a scaffold to remember.

The version probe is cached per **sandbox** handle. That revises ADR 0022, which rejected caching it for saving one fast command per transfer; every **iteration** needs it now.
