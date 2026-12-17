# An absorbed submodule is a host repo

## Context

Sandcastle reads a repo's `.git` in four places before it runs git on the **host** or builds the **sandbox**'s git mounts: `resolveGitDirPins` (`src/hostGitDir.ts`), `resolveGitMounts` (`src/SandboxFactory.ts`), `gitDirsOf` (`src/gitMountsAtStart.ts`) and `controlPathsOf` (`src/protectGitMounts.ts`). Each parses the pointer itself, and each knows two of git's three layouts: a `.git` directory, and a `.git` file for a linked **worktree** (`<common dir>/worktrees/<name>`, with a `commondir` file leading back).

The third is an **absorbed submodule**: a **host repo** that is a git submodule whose git dir git keeps inside its superproject's. Its `.git` is a file pointing at `<superproject>/.git/modules/<name>`, and there is no `commondir`, because that directory is itself the common dir. For such a **host repo** the pins refuse (`Refusing to run git on the host`), and the mount readers would take the git dir for a **worktree**'s admin dir, leaving its `config`, `hooks` and `info` writable from the **sandbox**.

The workaround lived in a **config directory**: a template created a temporary linked **worktree** of the submodule, passed it to Sandcastle as `cwd`, copied `.env` and `node_modules` into it, fast-forwarded the real checkout after each merge and copied the run logs back. Around 170 lines, in every repo that is a submodule, because the library knew two of three layouts.

## Decision

- One reader classifies a `.git` as a directory, a linked **worktree** or an **absorbed submodule**, and returns its git dir and common dir. The four places use it; none parses a pointer itself.
- An **absorbed submodule** is validated by its layout, as a linked **worktree** is: the pointer's target exists as a directory, has no `commondir` file of its own, lies under the `modules` directory of a `.git` directory (git names it after the submodule's path in its superproject, `repositories/sandcastle` for one at `repositories/sandcastle`), and holds a `HEAD`. Anything else is refused as before. Git is then pinned with `GIT_DIR` and `GIT_COMMON_DIR` both set to that directory, and `GIT_WORK_TREE` to the checkout.
- Sandcastle runs in the checkout itself. Runs with the **head** strategy see it as it is, uncommitted changes included. A **worktree** Sandcastle creates is registered under the git dir's `worktrees/`, and the **sandbox**'s git mounts cover that git dir and never the superproject's `.git`.
- Sandcastle never writes to the superproject. After a **merge-to-head** the superproject shows a changed submodule, as it does after a commit made there by hand.

## Considered Options

1. **Keep the template workaround.** Rejected: it disguises the checkout as a linked **worktree**, hides uncommitted changes from every run that works in the checkout, and every submodule repo carries the code.
2. **Accept any `.git` file whose target has no `commondir`.** Rejected: the **agent** can rewrite the pointer from inside the **sandbox**, and the pins exist so that a host-side git never follows one unchecked.
3. **Cross-check the superproject's `.gitmodules` and index.** Rejected: it means locating, and then trusting, a second repository, and the check runs git in a directory the **agent** may control too.
4. **Have Sandcastle create the temporary linked worktree itself.** Rejected: it keeps the copies of `.env` and `node_modules`, the temporary branch, the fast-forward and the log copy-back, all to spare four readers a third layout.

## Consequences

- The pins of an **absorbed submodule** have a normal repo's shape: the common dir is the git dir.
- The git overlay for Windows (`src/mountUtils.ts`) keeps its linked-**worktree** assumption. An **absorbed submodule** is not supported there.
- A **host repo** that _contains_ submodules is a different problem: its **worktrees** need those submodules checked out without repointing the git dirs they share with the main checkout. That is its own decision.
- [ADR 0024](https://github.com/mattpocock/sandcastle-decisions/issues/24)'s rule still holds: every git mount lands at its host path, read-only control files over their writable parents.
