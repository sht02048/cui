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
    "Decline button, the tile of an icon or a file, the paper of a draft, and the bars of the placeholder",
  ],
  ["--cui-foreground", "Text"],
  ["--cui-muted", "Surface of a block"],
  [
    "--cui-muted-foreground",
    "Description, reason, labels, notes and facts, and the title of an answered block",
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
    "Borders of the decline button, the tile of an icon or a file, the fields of a draft, the items of a list, and the one-line record",
  ],
  [
    "--cui-ring",
    "Focus outline, the line of the draft field in use, and the decline border on hover",
  ],
  ["--cui-format-pdf", "Letters on the tile of a PDF"],
  ["--cui-format-docx", "Letters on the tile of a Word document"],
  ["--cui-format-xlsx", "Letters on the tile of a spreadsheet"],
  ["--cui-format-csv", "Letters on the tile of a CSV file"],
  ["--cui-format-pptx", "Letters on the tile of slides"],
  ["--cui-format-md", "Letters on the tile of a Markdown file"],
  ["--cui-format-image", "Letters on the tile of an image"],
  ["--cui-format-video", "Letters on the tile of a video"],
  ["--cui-format-archive", "Letters on the tile of an archive"],
  ["--cui-format-page", "Letters on the tile of a web page"],
  ["--cui-format-file", "Letters on the tile of any other file"],
  ["--cui-radius-surface", "Corners of a block"],
  ["--cui-radius-control", "Corners of buttons and the one-line record"],
  ["--cui-font-family", "Font"],
  ["--cui-space-1", "Smallest gap"],
  ["--cui-space-2", "Gap between buttons, and padding of the items of a list"],
  [
    "--cui-space-3",
    "Padding and gaps of the connect and artifact cards, and padding of the paper of a draft",
  ],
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
