# Fork changes are a patch stack that rebases onto upstream

## Context

This repository is a fork, `cachemoney/sandcastle`, of `mattpocock/sandcastle`. The fork carries changes upstream is not asked for, and upstream moves quickly in the areas the fork touches: the host-git hardening, the **native sandbox providers**, and the **init templates**. A sync has to bring those upstream commits in without the fork's changes turning into a merge that is resolved once and never understood again.

## Decision

- `main` mirrors upstream `main`. It is only ever fast-forwarded to it; no fork commit lands on `main`.
- Fork changes live on `cachemoney/main` as a stack of small commits, one concern per commit, rebased onto `main` at each sync.
- A change prefers a new file to an edit of an upstream file: a new **init template** over an in-place one, a new script over a change to an existing one. An upstream file is edited when there is no new-file shape for the change, a bug in an upstream module, and then as little as the fix allows.
- Scaffolding that holds for one agent or one kind of **sandbox provider** goes in a fork-owned **init template**. The stock templates take only changes that hold for every agent and every **sandbox provider**.

A rebase conflict stays inside one small commit, where its purpose is known. A merge conflict is resolved against a tree of mixed changes. A new file cannot conflict. An in-place template edit conflicts with each upstream edit to that template.

## Considered Options

1. **Commit on `main` and sync by merging upstream.** Rejected: every sync is a merge commit whose conflicts spread across files, and `main` stops being comparable with upstream's.
2. **Keep the fork out of the library, as separate templates and scripts.** Rejected: the absorbed-submodule and OpenCode fixes are bugs in the library ([ADR 0026](./0026-absorbed-submodule-is-a-host-repo.md), [ADR 0028](./0028-opencode-run-standalone-on-v2.md)), and a template can only work around them.
3. **A patch queue outside git** (`format-patch` series, `quilt`). Rejected: a branch is a patch queue that every tool already reads.

## Consequences

- `git log main..cachemoney/main` is exactly the fork.
- An upstream change to a file the fork edits is reviewed again at each rebase; `git range-diff` shows what the rebase did to each commit.
- `scripts/sync-upstream.ts` fast-forwards `main` to `upstream/main`, rebases `cachemoney/main`, prints `git range-diff`, and runs the local verification gate. `.github/workflows/fork-ci.yml` verifies Linux (`bwrap`), macOS (`seatbelt`), and a GitHub-install smoke test on pushes to `cachemoney/main` before updating `cachemoney/dist`.
- Decisions of the fork are recorded here in `docs/adr/`, on `cachemoney/main` only, so `main` carries none of them. Upstream moved its own ADRs (`0001`–`0024`) to `mattpocock/sandcastle-decisions` (`eddd831`), so fork decisions stay numbered from `0025` onward with no collision or renumbering needed, and upstream's `docs/adr/README.md` is left unedited.
- Releases are distributed from `cachemoney/dist` and version tags on GitHub ([ADR 0027](./0027-fork-distributes-from-github.md)).
