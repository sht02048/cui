import type { z } from "zod";

import type { artifactDefinition } from "./artifact.schema.js";

export type ArtifactItem = z.output<typeof artifactDefinition.props>["items"][number];

interface Format {
  label: string;
  name: string;
  glyph: string;
  showsExtension?: boolean;
  opensOnly?: boolean;
}

const PAGE_GLYPH = "M7 8h10M7 12h10M7 16h6";
const TABLE_GLYPH = "M4 9h16M4 15h16M10 4v16";

export const FORMATS: Record<ArtifactItem["format"], Format> = {
  pdf: { label: "PDF", name: "PDF", glyph: PAGE_GLYPH },
  docx: { label: "DOCX", name: "Word document", glyph: PAGE_GLYPH },
  xlsx: { label: "XLSX", name: "Spreadsheet", glyph: TABLE_GLYPH },
  csv: { label: "CSV", name: "CSV", glyph: TABLE_GLYPH },
  pptx: { label: "PPTX", name: "Slides", glyph: "M4 6h16v11H4zM12 17v3" },
  md: { label: "MD", name: "Markdown", glyph: PAGE_GLYPH },
  image: {
    label: "IMG",
    name: "Image",
    glyph: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5",
    showsExtension: true,
  },
  video: { label: "VIDEO", name: "Video", glyph: "M9 7l8 5-8 5z", showsExtension: true },
  archive: {
    label: "ZIP",
    name: "Archive",
    glyph: "M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8",
    showsExtension: true,
  },
  page: {
    label: "WEB",
    name: "Web page",
    glyph: "M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16",
    opensOnly: true,
  },
  pr: {
    label: "PR",
    name: "Pull request",
    glyph:
      "M5 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 8v8M17 16V9a3 3 0 0 0-3-3h-3",
    opensOnly: true,
  },
  file: { label: "FILE", name: "File", glyph: PAGE_GLYPH, showsExtension: true },
};

export const isDownloadable = ({ format }: ArtifactItem) => !FORMATS[format].opensOnly;

export function toTileLabel({ format, extension = "" }: ArtifactItem): string {
  const { label, showsExtension } = FORMATS[format];
  const ownLabel = extension.trim().replace(/^\./, "").toUpperCase();
  return showsExtension && ownLabel !== "" ? ownLabel : label;
}
