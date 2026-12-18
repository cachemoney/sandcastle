# The fork distributes pre-built artifacts from GitHub

## Context

A **host repo** installs `@ai-hero/sandcastle` as an npm dependency. Because this **fork** is internal-only across the owner's projects, publishing a separate package (`@cachemoney/sandcastle`) to the public npm registry is unnecessary overhead and requires npm registry credentials and per-repo alias configuration.

Installing directly from `cachemoney/main` via a GitHub dependency (`github:cachemoney/sandcastle#cachemoney/main`) also fails as the repository stands: `dist/` is git-ignored, and `package.json`'s `prepare` script runs `husky` rather than building the package. Renaming the package in the source would touch every import under `src/`, every **init template**, the tests, and the docs, creating permanent rebase friction against **upstream**.

## Decision

- The source on `cachemoney/main` keeps the package name `@ai-hero/sandcastle`, and leaves `package.json` and `CHANGELOG.md` identical to **upstream** `main`.
- `scripts/release-fork.ts` builds `dist/` with the fork version injected into `__SANDCASTLE_VERSION__`, stages the `npm pack` file list with a cleaned `package.json` (`scripts` and `devDependencies` stripped, `repository.url` pointed at `https://github.com/cachemoney/sandcastle`, `name` kept as `@ai-hero/sandcastle`), and commits the result onto an orphan `cachemoney/dist` branch (plus optional annotated tags `v<upstreamVersion>-cachemoney.<n>`).
- A **host repo** installs directly from GitHub with no npm alias:
  - Pinned: `"@ai-hero/sandcastle": "github:cachemoney/sandcastle#v0.20.0-cachemoney.1"`
  - Rolling: `"@ai-hero/sandcastle": "github:cachemoney/sandcastle#cachemoney/dist"`
- `.github/workflows/fork-ci.yml` runs the Linux (`bwrap`) and macOS (`seatbelt`) verification suites plus a GitHub-install smoke test on every push to `cachemoney/main`, and updates `cachemoney/dist` automatically when green.

## Considered Options

1. **Publish to npm under `@cachemoney/sandcastle` with an npm alias.** Rejected: adds public-registry publishing, npm authentication, and alias syntax for an internal-only workflow.
2. **Build on install via `prepare` on `cachemoney/main`.** Rejected: edits upstream `package.json` (causing release rebase conflicts), forces every consumer and **sandbox** to install `devDependencies` and compile TypeScript on `npm install`, and takes much longer.
3. **Rename the package in the source.** Rejected: creates a permanent diff across imports, **init templates**, tests, and docs on every rebase.
4. **`npm link` or `file:` dependencies.** Useful while developing the fork locally, but rejected for **host repos** installed from a lockfile or inside a **sandbox**.

## Consequences

- `package.json` and `CHANGELOG.md` on `cachemoney/main` stay identical to **upstream** `main`, eliminating version/changelog rebase conflicts.
- `npm install github:cachemoney/sandcastle#...` installs only runtime dependencies and skips lifecycle scripts (`husky`), keeping installs fast and deterministic across **host repos** and private clones.
- `cachemoney/dist` holds an independent orphan history of built artifacts and is never merged into `main` or `cachemoney/main`.
- Fork versions are derived from **upstream**'s `package.json` version at release time (`<upstreamVersion>-cachemoney.<n>` for tagged releases; `<upstreamVersion>-cachemoney.dev.<sha>` for rolling `cachemoney/dist` builds).
