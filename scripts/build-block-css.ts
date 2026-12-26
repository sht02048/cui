import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "lightningcss";

export interface BlockCss {
  plain: string;
  layered: string;
}

const LAYER = "cui";

function format(filename: string, css: string): string {
  return transform({ filename, code: Buffer.from(css), minify: false }).code.toString();
}

export function buildBlockCss(filename: string, css: string): BlockCss {
  return {
    plain: format(filename, css),
    layered: format(filename, `@layer ${LAYER} {\n${css}\n}`),
  };
}

export function listBlocks(registry: string): string[] {
  return readdirSync(registry).filter((name) =>
    existsSync(join(registry, name, `${name}.schema.ts`)),
  );
}

export function writeBlockCss(registry: string): string[] {
  const output = join(registry, "dist");
  rmSync(output, { recursive: true, force: true });
  return listBlocks(registry).flatMap((block) => {
    const source = join(registry, block, `${block}.css`);
    const { plain, layered } = buildBlockCss(source, readFileSync(source, "utf8"));
    const directory = join(output, block);
    mkdirSync(directory, { recursive: true });
    const files = [
      { path: join(directory, `${block}.css`), css: plain },
      { path: join(directory, `${block}.layer.css`), css: layered },
    ];
    for (const { path, css } of files) {
      writeFileSync(path, css);
    }
    return files.map(({ path }) => path);
  });
}

function main(): void {
  const registry = resolve(import.meta.dirname, "../registry");
  for (const path of writeBlockCss(registry)) {
    console.log(relative(registry, path));
  }
}

const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  realpathSync(entryPoint) === realpathSync(fileURLToPath(import.meta.url))
) {
  main();
}
