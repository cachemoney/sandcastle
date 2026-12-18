# The fork publishes under its own name and is installed under upstream's

## Context

A **host repo** installs `@ai-hero/sandcastle` from npm, and that package is upstream's, so no fix made in the fork reaches it that way. Installing from the fork's git URL does not work as the repository is: its `prepare` script runs husky, not the build, so a clone has no `dist/`. The name `@ai-hero/sandcastle` is upstream's on every registry the fork can publish to. Renaming the package in the source would change every import under `src/`, every **init template**, the tests and the docs, which is a permanent diff in each of those files.

## Decision

- The source keeps the name `@ai-hero/sandcastle`.
- `scripts/publish-fork.ts` builds, stages what a pack would hold, rewrites `name` in the staged `package.json` to `@cachemoney/sandcastle` and its `repository` to the fork's own repo, and publishes the staging directory. It is run by hand from `cachemoney/main`.
- A fork version is a prerelease of the next semver version changesets computes above the upstream version it is based on (patch or minor, depending on accumulated changesets), made with changesets' prerelease mode (`changeset pre enter cachemoney`): e.g. `0.21.0-cachemoney.0` above `0.20.0` when minor changesets are present (or `0.20.1-cachemoney.0` for patch-only), sorting above the upstream base and below upstream's next matching release.
- A **host repo** installs it under upstream's name with an npm alias: `"@ai-hero/sandcastle": "npm:@cachemoney/sandcastle@<version>"`. Its imports, and every **init template**, keep `@ai-hero/sandcastle`.

## Considered Options

1. **Rename the package in the source.** Rejected: a diff in every file that names the package, to be carried through every rebase, and **init templates** whose imports no longer match upstream's docs.
2. **Install from the git URL.** Rejected: it needs a `prepare` that builds, which installs devDependencies and runs the build in every consumer, and it pins a commit rather than a version.
3. **`npm link` or `file:`.** Right while developing the fork. Rejected for a **host repo** that anyone else, or an **agent** in a **sandbox**, installs from its lockfile.

## Consequences

- The published name and the name in the source differ. `@cachemoney/sandcastle` is the fork; `@ai-hero/sandcastle` on npm is upstream's.
- A **host repo**'s `package-lock.json` records the alias and its target.
- No fork release is ever published as `@ai-hero/sandcastle`, so nobody installs the fork by accident.
- Upstream's own release flow (`changeset publish`) would publish under upstream's name. It is not run on `cachemoney/main`; see [ADR 0025](./0025-fork-changes-are-a-patch-stack.md).
