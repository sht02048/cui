import theme from "@cuikit/registry/theme.css?raw";

export interface TokenRow {
  name: string;
  light: string;
  dark: string | undefined;
  use: string;
}

const USES = new Map([
  [
    "--cui-background",
    "Decline button, the tile of an icon, the paper of a draft, and the bars of the placeholder",
  ],
  ["--cui-foreground", "Text"],
  ["--cui-muted", "Surface of a block"],
  [
    "--cui-muted-foreground",
    "Description, reason, labels and notes, and the title of an answered block",
  ],
  ["--cui-primary", "Approve, connect, and send buttons"],
  ["--cui-primary-foreground", "Text on the primary color"],
  [
    "--cui-destructive",
    "Approve button when the tone is danger, and the error of a failed connection",
  ],
  ["--cui-destructive-foreground", "Text on the destructive color"],
  [
    "--cui-border",
    "Borders of the decline button, the tile of an icon, the fields of a draft, and the one-line record",
  ],
  ["--cui-ring", "Focus outline, and the decline border on hover"],
  ["--cui-radius-surface", "Corners of a block"],
  ["--cui-radius-control", "Corners of buttons and the one-line record"],
  ["--cui-font-family", "Font"],
  ["--cui-space-1", "Smallest gap"],
  ["--cui-space-2", "Gap between buttons"],
  ["--cui-space-3", "Padding and gaps of the connect card, and padding of the paper of a draft"],
  ["--cui-space-4", "Gap above the buttons of the approval and the draft"],
  ["--cui-space-5", "Padding of the approval and the draft"],
]);

const readDeclarations = (css: string) =>
  new Map(
    [...css.matchAll(/(--cui-[\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
      name,
      value,
    ]),
  );

function describeUse(token: string): string {
  const use = USES.get(token);
  if (use === undefined) {
    throw new Error(`The token table has no use for ${token}.`);
  }
  return use;
}

const [lightCss = "", darkCss = ""] = theme.split(".dark,");
const darkValues = readDeclarations(darkCss);

export const tokenRows: TokenRow[] = [...readDeclarations(lightCss)].map(([name, light]) => ({
  name,
  light,
  dark: darkValues.get(name),
  use: describeUse(name),
}));
