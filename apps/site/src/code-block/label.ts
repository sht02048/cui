const LANGUAGE_LABELS = new Map([
  ["sh", "Terminal"],
  ["ts", "TypeScript"],
  ["tsx", "TypeScript"],
  ["json", "JSON"],
  ["yaml", "YAML"],
  ["css", "CSS"],
]);

export function labelCode(language: string, meta = ""): string {
  const title = /(?:^|\s)title="([^"]+)"/.exec(meta)?.[1];
  const label = title ?? LANGUAGE_LABELS.get(language);
  if (label === undefined) {
    throw new Error(`A code block in "${language}" has no label. Give it a title.`);
  }
  return label;
}
