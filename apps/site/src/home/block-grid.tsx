import "../stage/hosts.css";
import "./block-grid.css";

import { type ComponentType, useState } from "react";

import { type Host, HOSTS, toHostAttributes } from "../stage/hosts.ts";
import { SegmentedControl } from "../stage/segmented-control.tsx";
import { useHydrated } from "../stage/use-hydrated.ts";
import { LiveApproval } from "./live-approval.tsx";
import { LiveArtifact } from "./live-artifact.tsx";
import { LiveConnect } from "./live-connect.tsx";
import { LiveDraft } from "./live-draft.tsx";

interface Cell {
  name: string;
  summary: string;
  docs: string;
  Example: ComponentType;
}

const CELLS: readonly Cell[] = [
  {
    name: "Approval",
    summary: "Asks before the agent does something that can't be undone.",
    docs: "/blocks/approval/",
    Example: LiveApproval,
  },
  {
    name: "Connect",
    summary: "Asks the user to link an account the agent needs.",
    docs: "/blocks/connect/",
    Example: LiveConnect,
  },
  {
    name: "Draft",
    summary: "Shows an email or message the agent wrote. The user edits it in place, then sends.",
    docs: "/blocks/draft/",
    Example: LiveDraft,
  },
  {
    name: "Artifact",
    summary: "Hands over files, pages, or pull requests the agent made.",
    docs: "/blocks/artifact/",
    Example: LiveArtifact,
  },
];

export function BlockGrid() {
  const hydrated = useHydrated();
  const [host, setHost] = useState<Host>("light");

  return (
    <section aria-labelledby="blocks">
      <div className="block-grid-header">
        <div>
          <h2 id="blocks">Blocks</h2>
          <p>Four moments where the agent needs the user.</p>
        </div>
        <SegmentedControl label="host" options={HOSTS} value={host} onChange={setHost} />
      </div>
      <div className="block-grid">
        {CELLS.map(({ name, summary, docs, Example }) => (
          <figure key={name} className="cell">
            <div className="cell-host" {...toHostAttributes(host)}>
              <div className="cell-block">{hydrated && <Example />}</div>
            </div>
            <figcaption>
              <div>
                <strong id={`${name}-name`}>{name}</strong>
                <p>{summary}</p>
              </div>
              <a href={docs} aria-describedby={`${name}-name`}>
                Docs →
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
