// @vitest-environment node
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

const MAIN = resolve(import.meta.dirname, "main.ts");
const REGISTRY = resolve(import.meta.dirname, "../../../registry");
const BLOCK_FILES = ["approval.css", "approval.schema.ts", "approval.tsx"];

const reportSchema = z.strictObject({
  packageManager: z.string().nullable(),
  copiedFiles: z.array(z.string()),
  keptFiles: z.array(z.string()),
  addedPackages: z.array(z.strictObject({ name: z.string(), version: z.string() })),
  warnings: z.array(z.string()),
  errors: z.array(z.string()),
});
const packageJsonSchema = z.looseObject({ dependencies: z.record(z.string(), z.string()) });
const configSchema = z.strictObject({
  path: z.string(),
  css: z.string(),
  files: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
});

let app: string;

beforeEach(() => {
  app = mkdtempSync(join(tmpdir(), "cuikit-"));
  mkdirSync(join(app, ".git"));
});

afterEach(() => {
  rmSync(app, { recursive: true, force: true });
});

function createApp(dependencies: Record<string, string>, lockfile = "pnpm-lock.yaml"): void {
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "acme", dependencies }));
  writeFileSync(join(app, lockfile), "");
}

function run(...args: string[]) {
  return spawnSync(process.execPath, [MAIN, ...args], { cwd: app, encoding: "utf8" });
}

function addWith(registry: string, ...args: string[]) {
  const { status, stdout } = run(
    "add",
    ...args,
    "--yes",
    "--json",
    "--skip-install",
    "--registry",
    registry,
  );
  return { status, report: reportSchema.parse(JSON.parse(stdout)) };
}

const add = (...args: string[]) => addWith(REGISTRY, ...args);
const read = (path: string) => readFileSync(join(app, path), "utf8");
const readSource = (path: string) => readFileSync(join(REGISTRY, path), "utf8");
const readDependencies = () => packageJsonSchema.parse(JSON.parse(read("package.json")));
const readConfig = () => configSchema.parse(JSON.parse(read("cuikit.json")));

describe("cuikit add approval", () => {
  it("copies the three block files and records them in cuikit.json", () => {
    createApp({ "@a2ui/react": "^0.17.3", zod: "^4.0.0" });

    const { status, report } = add("approval");

    expect(status).toBe(0);
    expect(readdirSync(join(app, "blocks/approval")).toSorted()).toEqual(BLOCK_FILES);
    for (const file of BLOCK_FILES) {
      expect(read(`blocks/approval/${file}`)).toBe(readSource(`approval/${file}`));
    }
    expect(report.copiedFiles.toSorted()).toEqual(
      BLOCK_FILES.map((file) => `blocks/approval/${file}`),
    );
    expect(report.warnings).toEqual([]);
    expect(report.errors).toEqual([]);
    const config = readConfig();
    expect(config).toMatchObject({ path: "blocks", css: "plain" });
    expect(Object.keys(config.files).toSorted()).toEqual(
      BLOCK_FILES.map((file) => `approval/${file}`),
    );
  });

  it("puts blocks in src when the app has that folder", () => {
    createApp({ "@a2ui/react": "^0.17.3" });
    mkdirSync(join(app, "src"));

    add("approval");

    expect(existsSync(join(app, "src/blocks/approval/approval.tsx"))).toBe(true);
    expect(readConfig().path).toBe("src/blocks");
  });

  it("uses the path that cuikit.json has", () => {
    createApp({ "@a2ui/react": "^0.17.3" });
    writeFileSync(join(app, "cuikit.json"), JSON.stringify({ path: "app/chat" }));

    const { report } = add("approval");

    expect(existsSync(join(app, "app/chat/approval/approval.tsx"))).toBe(true);
    expect(report.copiedFiles).toContain("app/chat/approval/approval.tsx");
  });

  it.each([
    { renderer: "@a2ui/react", adapters: ["@cuikit/a2ui"] },
    { renderer: "@json-render/react", adapters: ["@cuikit/json-render"] },
  ])("adds the runtime and the adapter for $renderer", ({ renderer, adapters }) => {
    createApp({ [renderer]: "^0.1.0" });

    const { report } = add("approval");

    const packages = ["@cuikit/core", ...adapters];
    expect(report.addedPackages.map(({ name }) => name)).toEqual(packages);
    expect(Object.keys(readDependencies().dependencies).toSorted()).toEqual(
      [renderer, ...packages].toSorted(),
    );
    expect(readDependencies()["name"]).toBe("acme");
  });

  it("adds both adapters when the app has both renderers", () => {
    createApp({ "@a2ui/react": "^0.17.3", "@json-render/react": "^0.24.0" });

    expect(add("approval").report.addedPackages.map(({ name }) => name)).toEqual([
      "@cuikit/core",
      "@cuikit/a2ui",
      "@cuikit/json-render",
    ]);
  });

  it("fails and changes nothing when the renderer is unknown", () => {
    createApp({ react: "^19.0.0" });
    const before = readdirSync(app);

    const { status, report } = add("approval");

    expect(status).not.toBe(0);
    expect(report.errors.join()).toContain("--renderer a2ui or --renderer json-render");
    expect(readdirSync(app)).toEqual(before);
  });

  it("finds a renderer in peerDependencies", () => {
    createApp({});
    const packageJson = { peerDependencies: { "@json-render/react": "^0.24.0" } };
    writeFileSync(join(app, "package.json"), JSON.stringify(packageJson));

    expect(add("approval").report.addedPackages.map(({ name }) => name)).toContain(
      "@cuikit/json-render",
    );
  });

  it("does not warn about a package that is pinned to the version of the CLI", () => {
    createApp({ "@a2ui/react": "^0.17.3", zod: "^4.0.0" });
    const version = run("--version").stdout.trim();
    createApp({ "@a2ui/react": "^0.17.3", zod: "^4.0.0", "@cuikit/core": version });

    expect(add("approval").report.warnings).toEqual([]);
  });

  it("takes the renderer from --renderer", () => {
    createApp({ react: "^19.0.0" });

    const { status } = add("approval", "--renderer", "json-render");

    expect(status).toBe(0);
    expect(readDependencies().dependencies).toHaveProperty("@cuikit/json-render");
  });

  it("keeps the version of a package that the app already has and warns", () => {
    createApp({ "@a2ui/react": "^0.17.3", "@cuikit/core": "workspace:*" });

    const { report } = add("approval");

    expect(report.addedPackages.map(({ name }) => name)).toEqual(["@cuikit/a2ui"]);
    expect(readDependencies().dependencies["@cuikit/core"]).toBe("workspace:*");
    expect(report.warnings.join()).toContain("@cuikit/core at workspace:*");
  });

  it.each([
    { zod: {}, warns: true },
    { zod: { zod: "^3.25.0" }, warns: true },
    { zod: { zod: "3" }, warns: true },
    { zod: { zod: "^4.0.0" }, warns: false },
    { zod: { zod: "^3.25.0 || ^4.0.0" }, warns: false },
    { zod: { zod: "catalog:" }, warns: false },
  ])("with $zod in package.json, warns about zod: $warns", ({ zod, warns }) => {
    createApp({ "@a2ui/react": "^0.17.3", ...zod });

    expect(add("approval").report.warnings.join().includes("zod 4")).toBe(warns);
  });
});

describe("cuikit add for a block that is already there", () => {
  const FILE = "blocks/approval/approval.tsx";

  beforeEach(() => {
    createApp({ "@a2ui/react": "^0.17.3", zod: "^4.0.0" });
    add("approval");
  });

  it("changes nothing when the files are the same", () => {
    const { status, report } = add("approval");

    expect(status).toBe(0);
    expect(report).toMatchObject({ copiedFiles: [], keptFiles: [], addedPackages: [] });
  });

  it("keeps a changed file and warns until --force is passed", () => {
    const changed = `${read(FILE)} `;
    writeFileSync(join(app, FILE), changed);

    for (const { status, report } of [add("approval"), add("approval")]) {
      expect(status).toBe(0);
      expect(report.keptFiles).toEqual([FILE]);
      expect(report.warnings.join()).toContain(FILE);
      expect(read(FILE)).toBe(changed);
    }

    const { report } = add("approval", "--force");

    expect(report.copiedFiles).toEqual([FILE]);
    expect(report.warnings).toEqual([]);
    expect(read(FILE)).toBe(readSource("approval/approval.tsx"));
  });

  it("does not take a change of line endings for a change by the app", () => {
    writeFileSync(join(app, FILE), read(FILE).replaceAll("\n", "\r\n"));

    expect(add("approval").report.warnings).toEqual([]);
  });

  it("replaces a file that only the source changed", () => {
    const registry = join(app, "registry");
    mkdirSync(join(registry, "approval"), { recursive: true });
    writeFileSync(join(registry, "registry.json"), '{ "approval": ["approval.tsx"] }');
    writeFileSync(join(registry, "approval/approval.tsx"), "export {};\n");

    const { report } = addWith(registry, "approval");

    expect(report.copiedFiles).toEqual([FILE]);
    expect(read(FILE)).toBe("export {};\n");
  });

  it("records the files that it copied before a write failed", () => {
    const registry = join(app, "registry");
    mkdirSync(join(registry, "approval"), { recursive: true });
    const names = ["approval.tsx", "approval.css"];
    writeFileSync(join(registry, "registry.json"), JSON.stringify({ approval: names }));
    const release = (text: string) => {
      for (const name of names) {
        writeFileSync(join(registry, "approval", name), text);
      }
    };
    const css = join(app, "blocks/approval/approval.css");
    chmodSync(css, 0o444);
    release("/* 1 */\n");

    const failed = addWith(registry, "approval");
    chmodSync(css, 0o644);
    release("/* 2 */\n");
    const retried = addWith(registry, "approval");

    expect(failed.status).toBe(1);
    expect(failed.report.copiedFiles).toEqual([FILE]);
    expect(retried.report).toMatchObject({ keptFiles: [], warnings: [] });
    expect(read(FILE)).toBe("/* 2 */\n");
  });

  it("copies nothing when a target cannot be read", () => {
    rmSync(join(app, "blocks"), { recursive: true });
    mkdirSync(join(app, FILE), { recursive: true });

    const { status, report } = add("approval");

    expect(status).toBe(1);
    expect(report.errors.join()).toContain(FILE);
    expect(readdirSync(join(app, "blocks/approval"))).toEqual(["approval.tsx"]);
  });

  it("does not overwrite a file that cuikit did not copy", () => {
    rmSync(join(app, "cuikit.json"));
    writeFileSync(join(app, FILE), "export const mine = 1;\n");

    expect(add("approval").report.keptFiles).toEqual([FILE]);
    expect(read(FILE)).toBe("export const mine = 1;\n");
  });
});

describe("cuikit add with CSS", () => {
  let registry: string;

  beforeEach(() => {
    registry = join(app, "registry");
    const files = {
      "registry.json": '{ "note": ["note.tsx", "note.css"], "theme": ["theme.css"] }',
      "note/note.tsx": "export {};\n",
      "note/note.css": ":where(p) {\n  margin: 0;\n}\n",
      "theme/theme.css": ":root {\n  --cui-radius-surface: 0;\n}\n",
    };
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(join(registry, path, ".."), { recursive: true });
      writeFileSync(join(registry, path), content);
    }
  });

  it("puts block CSS in a layer, and remembers the choice", () => {
    createApp({ "@a2ui/react": "^0.17.3" });
    const layered = "@layer cui {\n  :where(p) {\n    margin: 0;\n  }\n}\n";

    addWith(registry, "note", "--css", "layer");
    expect(read("blocks/note/note.css")).toBe(layered);

    addWith(registry, "note", "--force");
    expect(read("blocks/note/note.css")).toBe(layered);
    expect(readConfig().css).toBe("layer");
  });

  it("adds an optional CSS file outside a layer, without a renderer or packages", () => {
    createApp({});

    const { status, report } = addWith(registry, "theme", "--css", "layer");

    expect(status).toBe(0);
    expect(report.addedPackages).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(read("blocks/theme/theme.css")).toBe(":root {\n  --cui-radius-surface: 0;\n}\n");
  });
});

describe("the optional CSS files", () => {
  it.each(["theme", "a2ui-bridge"])("include %s", (name) => {
    createApp({});

    expect(add(name).report.copiedFiles).toEqual([`blocks/${name}/${name}.css`]);
    expect(read(`blocks/${name}/${name}.css`)).toBe(readSource(`${name}/${name}.css`));
  });
});

describe("the package manager", () => {
  it.each([
    ["pnpm-lock.yaml", "pnpm"],
    ["package-lock.json", "npm"],
    ["npm-shrinkwrap.json", "npm"],
    ["bun.lock", "bun"],
    ["bun.lockb", "bun"],
  ])("comes from %s", (lockfile, packageManager) => {
    createApp({ "@a2ui/react": "^0.17.3" }, lockfile);

    expect(add("approval").report.packageManager).toBe(packageManager);
  });

  it("comes from the lockfile of the workspace that the app is in", () => {
    createApp({}, "bun.lock");
    const workspace = app;
    app = join(workspace, "apps/web");
    mkdirSync(app, { recursive: true });
    writeFileSync(join(app, "package.json"), '{ "dependencies": { "@a2ui/react": "^0.17.3" } }');

    const { report } = add("approval");
    app = workspace;

    expect(report.packageManager).toBe("bun");
  });

  it("is not guessed without a lockfile, and the packages are only written", () => {
    createApp({ "@a2ui/react": "^0.17.3" }, "yarn.lock");

    const { status, stdout } = run("add", "approval", "--yes", "--json", "--registry", REGISTRY);
    const report = reportSchema.parse(JSON.parse(stdout));

    expect(status).toBe(0);
    expect(report.packageManager).toBeNull();
    expect(report.warnings.join()).toContain("Install them");
    expect(readDependencies().dependencies).toHaveProperty("@cuikit/core");
  });
});

describe("the installation", () => {
  beforeEach(() => {
    createApp({ "@a2ui/react": "^0.17.3", zod: "^4.0.0" });
  });

  function addWithFakePnpm(exitCode: number) {
    const bin = join(app, "bin");
    mkdirSync(bin, { recursive: true });
    const script = `#!/bin/sh\necho "$@" > installed\necho noise\nexit ${exitCode}\n`;
    writeFileSync(join(bin, "pnpm"), script, { mode: 0o755 });
    const { status, stdout } = spawnSync(
      process.execPath,
      [MAIN, "add", "approval", "--yes", "--json", "--registry", REGISTRY],
      {
        cwd: app,
        encoding: "utf8",
        env: { ...process.env, PATH: `${bin}:${process.env["PATH"] ?? ""}` },
      },
    );
    return { status, report: reportSchema.parse(JSON.parse(stdout)) };
  }

  it("runs the package manager and keeps its output out of the JSON", () => {
    const { status, report } = addWithFakePnpm(0);

    expect(status).toBe(0);
    expect(read("installed")).toContain("install");
    expect(report.addedPackages).toHaveLength(2);
    expect(report.copiedFiles).toHaveLength(3);
  });

  it("runs for packages that are in package.json but not in node_modules", () => {
    add("approval");
    expect(existsSync(join(app, "installed"))).toBe(false);

    expect(addWithFakePnpm(0).report.addedPackages).toEqual([]);
    expect(read("installed")).toContain("install");
  });

  it("runs for added packages although a folder with that name is in node_modules", () => {
    for (const name of ["core", "a2ui"]) {
      mkdirSync(join(app, "node_modules/@cuikit", name), { recursive: true });
    }

    expect(addWithFakePnpm(0).report.addedPackages).toHaveLength(2);
    expect(read("installed")).toContain("install");
  });

  it("does not run when the packages are installed", () => {
    add("approval");
    for (const name of ["core", "a2ui"]) {
      mkdirSync(join(app, "node_modules/@cuikit", name), { recursive: true });
    }

    expect(addWithFakePnpm(1).status).toBe(0);
    expect(existsSync(join(app, "installed"))).toBe(false);
  });

  it("restores package.json and copies nothing when the package manager fails", () => {
    const { status, report } = addWithFakePnpm(1);

    expect(status).toBe(1);
    expect(report.errors.join()).toContain("pnpm install");
    expect(report).toMatchObject({ addedPackages: [], copiedFiles: [] });
    expect(readDependencies().dependencies).not.toHaveProperty("@cuikit/core");
    expect(existsSync(join(app, "blocks"))).toBe(false);
    expect(existsSync(join(app, "cuikit.json"))).toBe(false);
  });
});

describe("wrong input", () => {
  it.each([
    { args: ["approval", "nope"], message: "Unknown: nope. You can add: approval" },
    { args: ["approval", "--css", "sass"], message: "--css" },
    { args: ["approval", "--wrong"], message: "--wrong" },
    { args: [], message: "Name at least one block" },
  ])("reports $args as JSON", ({ args, message }) => {
    createApp({ "@a2ui/react": "^0.17.3" });

    const { status, report } = add(...args);

    expect(status).toBe(1);
    expect(report.errors.join()).toContain(message);
    expect(existsSync(join(app, "cuikit.json"))).toBe(false);
  });

  it("asks for an option instead of waiting when there is no terminal", () => {
    createApp({ react: "^19.0.0" });

    const { status, stderr } = run("add", "approval", "--skip-install", "--registry", REGISTRY);

    expect(status).toBe(1);
    expect(stderr).toContain("--renderer a2ui");
  });
});
