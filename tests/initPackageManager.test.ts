import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { CLI_BIN } from "./helpers/runCli.js";

// `sandcastle init` in a host project: which package manager it detects, the
// install and run commands it prints in the next steps, and when the planner
// templates need zod on the host. The CLI runs as the built bin (dist/main.js)
// in a subprocess, with every prompt answered by a flag (stdin is not a TTY).
// Nothing is installed: --install-template-deps is false or not needed.

interface CliResult {
  readonly exitCode: number;
  readonly output: string;
}

/** A fresh git repo holding `files`; removed when the test finishes. */
const hostProject = (files: Record<string, string>): string => {
  const repo = mkdtempSync(path.join(tmpdir(), "e2e-init-pm-"));
  onTestFinished(() => {
    rmSync(repo, { recursive: true, force: true });
  });
  execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
  for (const [file, content] of Object.entries(files)) {
    writeFileSync(path.join(repo, file), content);
  }
  return repo;
};

const sandcastleInit = async (
  cwd: string,
  options: {
    readonly template: string;
    readonly installTemplateDeps?: "false";
    readonly sandbox?: string;
    readonly issueTracker?: string;
    readonly agent?: string;
    readonly model?: string;
  },
): Promise<CliResult> => {
  const args = [
    CLI_BIN,
    "init",
    "--agent",
    options.agent ?? "claude-code",
    "--sandbox",
    options.sandbox ?? "docker",
    "--issue-tracker",
    options.issueTracker ?? "github-issues",
    "--create-label",
    "false",
    "--build-image",
    "false",
    "--template",
    options.template,
    ...(options.model === undefined ? [] : ["--model", options.model]),
    ...(options.installTemplateDeps === undefined
      ? []
      : ["--install-template-deps", options.installTemplateDeps]),
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd });
    let output = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      output += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      output += chunk;
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolve({ exitCode: exitCode ?? -1, output });
    });
  });
};

/** The line of a scaffolded `.env.example` that sets `key`. */
const envExampleLine = (repo: string, key: string): string => {
  const line = scaffolded(repo, ".env.example")
    .split("\n")
    .find((l) => l.startsWith(`${key}=`));
  if (line === undefined) {
    throw new Error(`.env.example has no ${key}= line`);
  }
  return line;
};

/** A package.json with no scripts, so init writes an install hook. */
const PACKAGE_JSON = { "package.json": JSON.stringify({ name: "host" }) };

/** Init with the planner template, declining the zod install. */
const initPlanner = async (files: Record<string, string>) =>
  sandcastleInit(hostProject(files), {
    template: "parallel-planner",
    installTemplateDeps: "false",
  });

const MISSING_DEPS_FLAG =
  "--install-template-deps is required in non-interactive mode";
const SCHEMA_STEP = "Install a schema validator for the planner's";

// One CLI process at a time: they take about a second each, and running them
// all at once starves the other test files on a small CI machine.
describe("sandcastle init: host package manager", () => {
  it("assumes npm when there is no lockfile or packageManager field", async () => {
    const result = await initPlanner(PACKAGE_JSON);

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "the `npm install --no-audit --no-fund` in the onSandboxReady hook",
    );
    expect(result.output).toContain(
      "the template uses Zod (`npm install zod`)",
    );
    expect(result.output).toContain("Run `npm run sandcastle` to start");
  });

  it.each([
    { file: "pnpm-lock.yaml", pm: "pnpm", addZod: "pnpm add zod" },
    { file: "yarn.lock", pm: "yarn", addZod: "yarn add zod" },
    { file: "bun.lockb", pm: "bun", addZod: "bun add zod" },
    { file: "bun.lock", pm: "bun", addZod: "bun add zod" },
  ])(
    "detects $pm from $file and prints its commands",
    async ({ file, pm, addZod }) => {
      const result = await initPlanner({ ...PACKAGE_JSON, [file]: "" });

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).toContain(
        `the \`${pm} install\` in the onSandboxReady hook`,
      );
      expect(result.output).toContain(`the template uses Zod (\`${addZod}\`)`);
      expect(result.output).toContain(`Run \`${pm} run sandcastle\` to start`);
    },
  );

  it("treats package-lock.json as npm", async () => {
    const result = await initPlanner({
      ...PACKAGE_JSON,
      "package-lock.json": "",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "the `npm install --no-audit --no-fund` in the onSandboxReady hook",
    );
    expect(result.output).toContain(
      "the template uses Zod (`npm install zod`)",
    );
  });

  it("prefers the package.json packageManager field over a lockfile", async () => {
    const result = await initPlanner({
      "package-lock.json": "",
      "package.json": JSON.stringify({
        name: "host",
        packageManager: "pnpm@9.1.0",
      }),
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain("the template uses Zod (`pnpm add zod`)");
  });

  it("ignores an unrecognised packageManager field and uses the lockfile", async () => {
    const result = await initPlanner({
      "yarn.lock": "",
      "package.json": JSON.stringify({
        name: "host",
        packageManager: "deno@1.0.0",
      }),
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain("the template uses Zod (`yarn add zod`)");
  });

  it.each(["{ not json", "null", "[]", '"pnpm@9.1.0"'])(
    "uses the lockfile when package.json is %s",
    async (content) => {
      const result = await initPlanner({
        "yarn.lock": "",
        "package.json": content,
      });

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).toContain("the template uses Zod (`yarn add zod`)");
    },
  );
}, 60_000);

// The scaffolded image ships only npm (#177), so switching the hook to another
// package manager also means adding it to the image.
describe("sandcastle init: the package manager in the image", () => {
  const COREPACK_STEP =
    "add `RUN corepack enable` to .sandcastle/Dockerfile, before its `USER` line";

  it.each(["pnpm-lock.yaml", "yarn.lock"])(
    "tells a %s project to enable corepack in the Dockerfile",
    async (lockfile) => {
      const result = await initPlanner({ ...PACKAGE_JSON, [lockfile]: "" });

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).toContain(COREPACK_STEP);
    },
  );

  it("tells a bun project to install bun in the Dockerfile", async () => {
    const result = await initPlanner({ ...PACKAGE_JSON, "bun.lock": "" });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "The image has no bun: install it in .sandcastle/Dockerfile, before its `USER` line (`RUN npm install -g bun`)",
    );
    expect(result.output).not.toContain("corepack");
  });

  it("names the Containerfile for podman", async () => {
    const result = await sandcastleInit(
      hostProject({ ...PACKAGE_JSON, "pnpm-lock.yaml": "" }),
      {
        template: "simple-loop",
        sandbox: "podman",
      },
    );

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "add `RUN corepack enable` to .sandcastle/Containerfile",
    );
  });

  it("says nothing about the image for a native sandbox", async () => {
    const result = await sandcastleInit(
      hostProject({ ...PACKAGE_JSON, "pnpm-lock.yaml": "" }),
      {
        template: "simple-loop",
        sandbox: "bwrap",
      },
    );

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "the `pnpm install` in the onSandboxReady hook",
    );
    expect(result.output).not.toContain("corepack");
  });

  it("says nothing for beads, whose image already enables corepack", async () => {
    const result = await sandcastleInit(
      hostProject({ ...PACKAGE_JSON, "pnpm-lock.yaml": "" }),
      {
        template: "simple-loop",
        issueTracker: "beads",
      },
    );

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "the `pnpm install` in the onSandboxReady hook",
    );
    expect(result.output).not.toContain("RUN corepack enable");
  });

  it("says nothing for an npm project", async () => {
    const result = await initPlanner(PACKAGE_JSON);

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).not.toContain("corepack");
  });
}, 60_000);

describe("sandcastle init: zod for the planner templates", () => {
  it.each(["parallel-planner", "parallel-planner-with-review"])(
    "%s asks whether to install zod when the host has no package.json",
    async (template) => {
      const result = await sandcastleInit(hostProject({}), { template });

      expect(result).toMatchObject({ exitCode: 1 });
      expect(result.output).toContain(MISSING_DEPS_FLAG);
    },
  );

  it.each(["simple-loop", "blank"])(
    "%s needs no schema validator",
    async (template) => {
      const result = await sandcastleInit(hostProject({}), { template });

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).not.toContain(SCHEMA_STEP);
    },
  );

  it("asks whether to install zod when package.json doesn't declare it", async () => {
    const result = await sandcastleInit(
      hostProject({
        "package.json": JSON.stringify({
          name: "host",
          dependencies: { effect: "^3" },
        }),
      }),
      { template: "parallel-planner" },
    );

    expect(result).toMatchObject({ exitCode: 1 });
    expect(result.output).toContain(MISSING_DEPS_FLAG);
  });

  it.each(["dependencies", "devDependencies"])(
    "skips zod when package.json declares it in %s",
    async (key) => {
      const result = await sandcastleInit(
        hostProject({
          "package.json": JSON.stringify({
            name: "host",
            [key]: { zod: "^3" },
          }),
        }),
        { template: "parallel-planner" },
      );

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).not.toContain(SCHEMA_STEP);
    },
  );

  it.each(["{ not json", "null", "[]", '"zod"'])(
    "asks whether to install zod when package.json is %s",
    async (content) => {
      const result = await sandcastleInit(
        hostProject({ "package.json": content }),
        { template: "parallel-planner" },
      );

      expect(result).toMatchObject({ exitCode: 1 });
      expect(result.output).toContain(MISSING_DEPS_FLAG);
    },
  );
}, 60_000);

/** A scaffolded file's text. */
const scaffolded = (repo: string, file: string): string =>
  readFileSync(path.join(repo, ".sandcastle", file), "utf8");

/** Every prompt file the planner-with-review template scaffolds. */
const PLANNER_PROMPTS = [
  "implement-prompt.md",
  "merge-prompt.md",
  "plan-prompt.md",
  "review-prompt.md",
];

/** package.json with the given scripts. */
const packageJson = (fields: Record<string, unknown>) => ({
  "package.json": JSON.stringify({ name: "host", ...fields }),
});

// Init writes an install, typecheck or test command only when the host's
// package.json backs it, and never assumes a project is a Node project.
describe("sandcastle init: the install and check commands it writes", () => {
  it("writes no install, typecheck or test command without a package.json", async () => {
    const repo = hostProject({ "pom.xml": "<project />" });
    const result = await sandcastleInit(repo, { template: "simple-loop" });

    expect(result).toMatchObject({ exitCode: 0 });
    const main = scaffolded(repo, "main.mts");
    expect(main).toContain("onSandboxReady: []");
    expect(main).not.toContain("npm install");
    const prompt = scaffolded(repo, "prompt.md");
    expect(prompt).not.toMatch(/npm|CHECK_COMMANDS|\*\*Verify\*\*/u);
    // The steps after the dropped one are renumbered.
    expect(prompt).toContain("3. **Execute**");
    expect(prompt).toContain("4. **Commit**");
    expect(prompt).toContain("5. **Close**");
    // No hook, so no next step about it.
    expect(result.output).not.toContain("onSandboxReady hook is a safety net");
  });

  it("drops the planner's verify steps and their section without a package.json", async () => {
    const repo = hostProject({});
    const result = await sandcastleInit(repo, {
      template: "parallel-planner-with-review",
      installTemplateDeps: "false",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(scaffolded(repo, "main.mts")).toMatch(
      /onSandboxReady: \[\],?\s*\}/u,
    );
    for (const file of PLANNER_PROMPTS) {
      expect(scaffolded(repo, file)).not.toMatch(/npm run|CHECK_COMMANDS/u);
    }
    const implement = scaffolded(repo, "implement-prompt.md");
    expect(implement).not.toContain("FEEDBACK LOOPS");
    expect(implement).toContain("4. REFACTOR the code\n\n# COMMIT");
    expect(scaffolded(repo, "merge-prompt.md")).toContain(
      "choosing the correct resolution\n\nAfter all branches are merged",
    );
  });

  it("installs with npm but writes no checks for a package.json without scripts", async () => {
    const repo = hostProject(packageJson({ scripts: { build: "tsc" } }));
    const result = await sandcastleInit(repo, { template: "simple-loop" });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(scaffolded(repo, "main.mts")).toContain(
      'onSandboxReady: [{ command: "npm install --no-audit --no-fund" }]',
    );
    const prompt = scaffolded(repo, "prompt.md");
    expect(prompt).not.toMatch(/npm run|CHECK_COMMANDS|\*\*Verify\*\*/u);
    expect(prompt).toContain("4. **Commit**");
    expect(result.output).toContain(
      "the `npm install --no-audit --no-fund` in the onSandboxReady hook",
    );
  });

  it.each([
    { lock: "package-lock.yaml", install: "npm install --no-audit --no-fund" },
    { lock: "pnpm-lock.yaml", install: "pnpm install" },
  ])(
    "keeps the hook's timeout when it writes the $install install",
    async ({ lock, install }) => {
      const repo = hostProject({ ...PACKAGE_JSON, [lock]: "" });
      const result = await sandcastleInit(repo, {
        template: "parallel-planner-with-review",
        installTemplateDeps: "false",
      });

      expect(result.exitCode).toBe(0);
      expect(scaffolded(repo, "main.mts")).toMatch(
        new RegExp(
          `onSandboxReady: \\s*\\[\\s*\\{ command: "${install}", timeoutMs: 300_000 \\},?\\s*\\],?`,
          "u",
        ),
      );
    },
  );

  it.each([
    {
      url: "https://github.com/octo-org/widgets.git",
      repo: "octo-org/widgets",
    },
    { url: "https://github.com/octo-org/widgets", repo: "octo-org/widgets" },
    { url: "git@github.com:octo-org/widgets.git", repo: "octo-org/widgets" },
    {
      url: "ssh://git@github.example.com/octo-org/widgets.git",
      repo: "octo-org/widgets",
    },
  ])(
    "fills GH_REPO in .env.example from an origin of $url",
    async ({ url, repo }) => {
      const project = hostProject(PACKAGE_JSON);
      execFileSync("git", ["remote", "add", "origin", url], {
        cwd: project,
        stdio: "ignore",
      });
      const result = await sandcastleInit(project, {
        template: "simple-loop",
      });

      expect(result.exitCode).toBe(0);
      expect(envExampleLine(project, "GH_REPO")).toBe(`GH_REPO=${repo}`);
    },
  );

  it("leaves GH_REPO empty without an origin remote", async () => {
    const repo = hostProject(PACKAGE_JSON);
    const result = await sandcastleInit(repo, { template: "simple-loop" });

    expect(result.exitCode).toBe(0);
    expect(envExampleLine(repo, "GH_REPO")).toBe("GH_REPO=");
  });

  it("runs both scripts when package.json has typecheck and test", async () => {
    const repo = hostProject(
      packageJson({ scripts: { typecheck: "tsc", test: "vitest" } }),
    );
    const result = await sandcastleInit(repo, {
      template: "parallel-planner-with-review",
      installTemplateDeps: "false",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(scaffolded(repo, "main.mts")).toMatch(
      /onSandboxReady: \s*\[\s*\{ command: "npm install --no-audit --no-fund", timeoutMs: 300_000 \},?\s*\],?/u,
    );
    expect(scaffolded(repo, "implement-prompt.md")).toContain(
      "Before committing, run `npm run typecheck` and `npm run test` and make sure they pass.",
    );
    expect(scaffolded(repo, "merge-prompt.md")).toContain(
      "3. After resolving conflicts, run `npm run typecheck` and `npm run test` to verify everything works",
    );
  });

  it("runs only the scripts that exist", async () => {
    const repo = hostProject(packageJson({ scripts: { test: "jest" } }));
    const result = await sandcastleInit(repo, {
      template: "sequential-reviewer",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(scaffolded(repo, "implement-prompt.md")).toContain(
      "4. **Verify** — run `npm run test` before committing.",
    );
  });

  it("uses a non-npm package manager for the install and the checks", async () => {
    const repo = hostProject({
      ...packageJson({ scripts: { typecheck: "tsc", test: "vitest" } }),
      "pnpm-lock.yaml": "",
    });
    const result = await sandcastleInit(repo, { template: "simple-loop" });

    expect(result).toMatchObject({ exitCode: 0 });
    const main = scaffolded(repo, "main.mts");
    expect(main).toContain('onSandboxReady: [{ command: "pnpm install" }]');
    expect(main).not.toMatch(/\bnpm install/u);
    const prompt = scaffolded(repo, "prompt.md");
    expect(prompt).toContain(
      "4. **Verify** — run `pnpm run typecheck` and `pnpm run test` before committing.",
    );
    expect(prompt).not.toMatch(/\bnpm run/u);
  });
}, 60_000);

const SCRIPT_STEP =
  'Add "sandcastle": "npx tsx .sandcastle/main.mts" to your package.json scripts';

// The next steps say how to start the agent by the same rule: a package.json
// script only when the host has a package.json.
describe("sandcastle init: the step that starts the agent", () => {
  it.each(["simple-loop", "sequential-reviewer"])(
    "%s runs the main file with npx tsx without a package.json",
    async (template) => {
      const result = await sandcastleInit(
        hostProject({ "pom.xml": "<project />" }),
        { template },
      );

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).toMatch(
        /\d\. Run `npx tsx \.sandcastle\/main\.mts` to start the agent/u,
      );
      expect(result.output).not.toContain("package.json scripts");
      expect(result.output).not.toContain("run sandcastle");
    },
  );

  it("numbers the blank template's run step after the dropped script step", async () => {
    const result = await sandcastleInit(hostProject({}), {
      template: "blank",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "4. Run `npx tsx .sandcastle/main.mts` to start the agent",
    );
    expect(result.output).not.toContain("package.json scripts");
    expect(result.output).not.toContain("5. ");
  });

  it.each<{
    readonly template: string;
    readonly files: Record<string, string>;
    readonly run: string;
  }>([
    { template: "simple-loop", files: {}, run: "npm run sandcastle" },
    {
      template: "blank",
      files: { "pnpm-lock.yaml": "" },
      run: "pnpm run sandcastle",
    },
  ])(
    "$template adds a script and runs it with $run with a package.json",
    async ({ template, files, run }) => {
      const result = await sandcastleInit(
        hostProject({ ...PACKAGE_JSON, ...files }),
        { template },
      );

      expect(result).toMatchObject({ exitCode: 0 });
      expect(result.output).toContain(SCRIPT_STEP);
      expect(result.output).toContain(`Run \`${run}\` to start the agent`);
      expect(result.output).not.toContain("Run `npx tsx");
    },
  );
}, 60_000);

describe("sandcastle init: the prompt that fits the scaffold to the project", () => {
  it("ends by printing a prompt naming the generated files", async () => {
    const result = await sandcastleInit(hostProject({}), {
      template: "simple-loop",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    const intro = result.output.indexOf(
      "To fit these files to your project, paste this prompt into your coding agent:",
    );
    expect(intro).toBeGreaterThan(result.output.indexOf("Next steps:"));
    expect(result.output).toContain(
      "Adapt the files `sandcastle init` generated in .sandcastle/ to this project: main.mts, the prompt files (*.md), Dockerfile.",
    );
    for (const topic of [
      "- Install:",
      "- Verify:",
      "- Dockerfile:",
      "- Hooks:",
    ]) {
      expect(result.output).toContain(topic);
    }
  });

  it("leaves the image out for a native sandbox", async () => {
    const result = await sandcastleInit(hostProject({}), {
      template: "simple-loop",
      sandbox: "bwrap",
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(result.output).toContain(
      "to this project: main.mts, the prompt files (*.md).",
    );
    expect(result.output).not.toContain("- Dockerfile:");
  });
}, 60_000);

// The fork's own template: the planner run with OpenCode in a native sandbox.
// It names its agent and its sandbox itself, so init can't rewrite it for
// other choices, and takes the model from a {{MODEL}} template argument.
describe("sandcastle init: the OpenCode planner template", () => {
  const TEMPLATE = "parallel-planner-with-review-opencode";
  const takes = {
    agent: "opencode",
    model: "zai/glm-5.3-flash",
    sandbox: "bwrap",
    issueTracker: "github-issues",
    template: TEMPLATE,
    installTemplateDeps: "false",
  } as const;

  it("gives every role the model, and keeps the agent and sandbox it names", async () => {
    const repo = hostProject(PACKAGE_JSON);
    const result = await sandcastleInit(repo, takes);

    expect(result.exitCode).toBe(0);
    const main = scaffolded(repo, "main.mts");
    expect(main.match(new RegExp(`: "${takes.model}"`, "gu"))).toHaveLength(4);
    expect(main).not.toContain("{{MODEL}}");
    expect(main).not.toMatch(/\bdocker\b|claudeCode/u);
    expect(main).toContain("seatbelt(options)");
    expect(main).toContain("bwrap(options)");
  });

  it.each([
    {
      choice: { sandbox: "docker" },
      written: "--sandbox bwrap or seatbelt",
    },
    {
      choice: { agent: "claude-code", model: "claude-opus-5-5" },
      written: "--agent opencode",
    },
    {
      choice: { issueTracker: "beads" },
      written: "--issue-tracker github-issues",
    },
  ])(
    "refuses a choice of $choice, naming what the template is written for",
    async ({ choice, written }) => {
      const repo = hostProject(PACKAGE_JSON);
      const result = await sandcastleInit(repo, { ...takes, ...choice });

      expect(result.exitCode).not.toBe(0);
      expect(result.output).toContain(
        `The ${TEMPLATE} template is written for ${written}.`,
      );
    },
  );
});
