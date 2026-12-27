"use client";

import { implementBlock } from "@cuikit/core";
import { useId, useState } from "react";

import { artifactDefinition } from "./artifact.schema.js";
import { type ArtifactItem, FORMATS, isDownloadable, toTileLabel } from "./artifact-formats.js";

const LOADING_LABEL = "Loading";
const INVALID_NOTICE = "This block can't be shown.";
const MAKING_LABEL = "Making…";
const UPDATED_NOTE = "Updated below";
const DOWNLOAD_ALL_LABEL = "Download all";

export const artifact = implementBlock(
  artifactDefinition,
  function Artifact({ state, props, emit }) {
    const labelId = useId();

    if (state === "streaming") {
      return <ArtifactPlaceholder />;
    }
    if (state === "invalid") {
      return (
        <section data-cui-slot="artifact" data-cui-state="invalid">
          <div data-cui-slot="artifact-card">
            <p data-cui-slot="artifact-invalid">{INVALID_NOTICE}</p>
          </div>
        </section>
      );
    }

    const { items, status, superseded = false } = props;
    const rows = items.map((item, index) => (
      <ArtifactRow
        key={index}
        item={item}
        titleId={`${labelId}-${index}`}
        onOpen={() => emit("open", { index })}
        onDownload={() => emit("download", { index })}
      />
    ));
    const making = status === "making";
    const isList = !making && items.length > 1;
    return (
      <section
        data-cui-slot="artifact"
        data-cui-state="ready"
        data-cui-status={status}
        data-cui-superseded={superseded}
        aria-labelledby={making || isList ? labelId : `${labelId}-0`}
      >
        <div data-cui-slot="artifact-card" aria-busy={making}>
          {making ? <MakingRow items={items} labelId={labelId} /> : null}
          {!making && !isList ? rows : null}
          {isList ? (
            <>
              <div data-cui-slot="artifact-header">
                <span id={labelId}>{`${items.length} files`}</span>
                {items.filter(isDownloadable).length > 1 ? (
                  <button
                    data-cui-slot="artifact-download-all"
                    type="button"
                    onClick={() => emit("downloadAll")}
                  >
                    {DOWNLOAD_ALL_LABEL}
                  </button>
                ) : null}
              </div>
              <ul data-cui-slot="artifact-list">
                {rows.map((row) => (
                  <li key={row.key} data-cui-slot="artifact-list-item">
                    {row}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        <p data-cui-slot="artifact-note" aria-live="polite">
          {superseded ? (
            <>
              <span aria-hidden="true">↓ </span>
              {UPDATED_NOTE}
            </>
          ) : null}
        </p>
      </section>
    );
  },
);

interface ArtifactRowProps {
  item: ArtifactItem;
  titleId: string;
  onOpen: () => void;
  onDownload: () => void;
}

function ArtifactRow({ item, titleId, onOpen, onDownload }: ArtifactRowProps) {
  const factsId = useId();
  const downloadable = isDownloadable(item);
  return (
    <div data-cui-slot="artifact-item">
      <button
        data-cui-slot="artifact-open"
        type="button"
        aria-labelledby={titleId}
        aria-describedby={factsId}
        onClick={onOpen}
      >
        <ArtifactPicture item={item} />
        <span data-cui-slot="artifact-text">
          <span data-cui-slot="artifact-title" id={titleId}>
            {item.title}
          </span>
          <span data-cui-slot="artifact-facts" id={factsId}>
            {[FORMATS[item.format].name, ...(item.details ?? [])].join(" · ")}
          </span>
        </span>
        {downloadable ? null : (
          <span data-cui-slot="artifact-open-mark" aria-hidden="true">
            ›
          </span>
        )}
      </button>
      {downloadable ? (
        <button
          data-cui-slot="artifact-download"
          type="button"
          aria-label={`Download ${item.title}`}
          onClick={onDownload}
        >
          <svg
            data-cui-slot="artifact-download-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

function ArtifactPicture({ item }: { item: ArtifactItem }) {
  const [brokenUrl, setBrokenUrl] = useState<string>();
  const { format, previewUrl } = item;

  if (format === "image" && previewUrl && previewUrl !== brokenUrl) {
    return (
      <img
        data-cui-slot="artifact-thumbnail"
        src={previewUrl}
        alt=""
        onError={() => setBrokenUrl(previewUrl)}
      />
    );
  }
  return (
    <span data-cui-slot="artifact-tile" data-cui-format={format} aria-hidden="true">
      <span data-cui-slot="artifact-fold" />
      <svg
        data-cui-slot="artifact-glyph"
        viewBox="0 0 24 24"
        fill={format === "video" ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={FORMATS[format].glyph} />
      </svg>
      <span data-cui-slot="artifact-extension">{toTileLabel(item)}</span>
    </span>
  );
}

function MakingRow({ items, labelId }: { items: readonly ArtifactItem[]; labelId: string }) {
  return (
    <div data-cui-slot="artifact-making">
      <span data-cui-slot="artifact-tile" aria-hidden="true">
        <span data-cui-slot="artifact-fold" />
        <span data-cui-slot="artifact-extension">···</span>
      </span>
      <span data-cui-slot="artifact-text">
        <span data-cui-slot="artifact-title" id={labelId}>
          {MAKING_LABEL}
        </span>
        <span data-cui-slot="artifact-facts">{items.map(({ title }) => title).join(" · ")}</span>
      </span>
    </div>
  );
}

function ArtifactPlaceholder() {
  return (
    <section
      data-cui-slot="artifact"
      data-cui-state="streaming"
      aria-busy="true"
      aria-label={LOADING_LABEL}
    >
      <div data-cui-slot="artifact-card">
        <div data-cui-slot="artifact-placeholder">
          <div data-cui-slot="artifact-placeholder-tile" />
          <div data-cui-slot="artifact-text">
            <div data-cui-slot="artifact-placeholder-title" />
            <div data-cui-slot="artifact-placeholder-facts" />
          </div>
        </div>
      </div>
    </section>
  );
}
