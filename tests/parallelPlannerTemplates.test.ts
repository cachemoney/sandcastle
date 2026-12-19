import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");

const TEMPLATES = ["parallel-planner", "parallel-planner-with-review"] as const;

const templateMain = (name: (typeof TEMPLATES)[number]): string =>
  readFileSync(path.join(ROOT, "src/templates", name, "main.mts"), "utf8");

const sectionBetween = (source: string, start: string, end: string): string => {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  expect(from, `missing "${start}"`).toBeGreaterThanOrEqual(0);
  expect(to, `missing "${end}" after "${start}"`).toBeGreaterThanOrEqual(0);
  return source.slice(from, to);
};

describe("parallel-planner templates (#1467)", () => {
  it.each(TEMPLATES)(
    "%s: planner and merger do not run npm install on the bind-mounted checkout",
    (template) => {
      const main = templateMain(template);

      const plan = sectionBetween(main, "Phase 1: Plan", "Phase 2:");
      const merge = main.slice(main.indexOf("Phase 3: Merge"));

      expect(plan).not.toMatch(/\bhooks\b/u);
      expect(merge).not.toMatch(/\bhooks\b/u);
      expect(plan).not.toContain("npm install");
      expect(merge).not.toContain("npm install");
    },
  );

  it.each(TEMPLATES)(
    "%s: only the worktree execute phase installs into a copied node_modules",
    (template) => {
      const main = templateMain(template);
      const execute = sectionBetween(main, "Phase 2:", "Phase 3: Merge");

      expect(execute).toMatch(/hooks:\s*installHooks/u);
      expect(execute).toContain("copyToWorktree");
      // A template may give the hook a timeout; init keeps it.
      expect(main).toMatch(
        /onSandboxReady: \s*\[\s*\{ command: "npm install"(?:, timeoutMs: [\d_]+)? \s*\},?\s*\]/u,
      );
    },
  );
});

const PLANNERS = [
  "parallel-planner",
  "parallel-planner-with-review",
  "parallel-planner-with-review-opencode",
] as const;

describe("planner templates honor recorded dependencies", () => {
  it.each(PLANNERS)(
    "%s: plan-prompt puts recorded blockers above inference",
    (template) => {
      const prompt = readFileSync(
        path.join(ROOT, "src/templates", template, "plan-prompt.md"),
        "utf8",
      );

      expect(prompt).toContain("Recorded dependencies come first");
      expect(prompt).toContain("blockedBy");
      expect(prompt).toContain('"blockedBy": []');
    },
  );

  it.each(PLANNERS)(
    "%s: main defers planned issues with recorded open blockers",
    (template) => {
      const main = readFileSync(
        path.join(ROOT, "src/templates", template, "main.mts"),
        "utf8",
      );

      // The plan carries each issue's recorded open blockers, and tolerates
      // a plan that skipped schema validation…
      expect(main).toContain("blockedBy: z.array(z.string()).default([])");
      expect(main).toContain("blockedBy ??= []");
      // …and the runner, not the planner's word alone, keeps them out of
      // a parallel wave.
      expect(main).toMatch(/blockedBy\.length > 0/u);
      expect(main).toMatch(/\bwave\.map\(/u);
      expect(main).toContain("deferred");
    },
  );
});
