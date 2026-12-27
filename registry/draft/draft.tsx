"use client";

import { type AnswerStatus, implementBlock } from "@cuikit/core";
import { type KeyboardEvent, useId, useState } from "react";
import type { z } from "zod";

import { draftDefinition } from "./draft.schema.js";

type DraftProps = z.output<typeof draftDefinition.props>;
type DraftText = Pick<DraftProps, "to" | "subject" | "body">;

interface Answer {
  event: "send" | "dismiss";
  text: DraftText;
  edited: boolean;
}

interface Review {
  status: AnswerStatus;
  agentText: DraftText;
  text: DraftText;
  answer: Answer | undefined;
}

const LOADING_LABEL = "Loading";
const INVALID_NOTICE = "This block can't be shown.";
const DISMISS_LABEL = "Not now";
const EDIT_NOTE = "Tap any part to edit. Nothing goes out until you send it.";
const KINDS: Record<DraftProps["kind"], { mark: string; label: string; toLabel: string }> = {
  email: { mark: "✉\uFE0E", label: "Email", toLabel: "To" },
  message: { mark: "#", label: "Message", toLabel: "Channel" },
};
const RESULT_MARKS: Partial<Record<AnswerStatus, string>> = { answered: "✓", expired: "–" };
const RESULT_LABELS: Record<AnswerStatus, string> = {
  pending: "",
  answered: "Sent",
  declined: "Not sent",
  expired: "Expired",
};

export const draft = implementBlock(draftDefinition, function Draft({ state, props, emit }) {
  const titleId = useId();
  const [savedReview, setReview] = useState<Review>();

  if (state === "streaming") {
    return <DraftPlaceholder />;
  }
  if (state === "invalid") {
    return (
      <section data-cui-slot="draft" data-cui-state="invalid">
        <p data-cui-slot="draft-invalid">{INVALID_NOTICE}</p>
      </section>
    );
  }

  const review = followAgent(savedReview, props);
  if (review !== savedReview) {
    setReview(review);
  }

  const { status } = props;
  const { agentText, text, answer } = review;
  const pending = status === "pending";
  const edited = !isSameText(text, agentText);
  const locked = answer !== undefined;
  const mark = RESULT_MARKS[status];
  const recorded = answer?.event === "send" || status === "declined" ? answer : undefined;
  const reply = (event: Answer["event"]) => {
    setReview({ ...review, answer: { event, text, edited } });
    if (event === "send") {
      emit("send", { ...text, edited });
    } else {
      emit("dismiss");
    }
  };
  return (
    <section
      data-cui-slot="draft"
      data-cui-state="ready"
      data-cui-status={status}
      data-cui-kind={props.kind}
      aria-labelledby={titleId}
    >
      {pending ? (
        <div data-cui-slot="draft-header">
          <span data-cui-slot="draft-kind">
            <span aria-hidden="true">{KINDS[props.kind].mark}</span>
            <span>{KINDS[props.kind].label}</span>
          </span>
          {edited ? (
            <span data-cui-slot="draft-edited">
              <span>Edited</span>
              <span aria-hidden="true">·</span>
              <button
                data-cui-slot="draft-undo"
                type="button"
                disabled={locked}
                onClick={() => setReview({ ...review, text: agentText })}
              >
                Undo
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
      {mark === undefined ? null : (
        <span data-cui-slot="draft-result-mark" aria-hidden="true">
          {mark}
        </span>
      )}
      <p data-cui-slot="draft-result" aria-live="polite">
        {RESULT_LABELS[status]}
      </p>
      <h2 data-cui-slot="draft-title" id={titleId}>
        {pending || status === "expired" ? props.title : toRecordTitle(recorded?.text ?? agentText)}
      </h2>
      {status === "answered" && (props.edited || recorded?.edited) ? (
        <span data-cui-slot="draft-result-edited">· edited</span>
      ) : null}
      {pending ? (
        <>
          <DraftPaper
            toLabel={KINDS[props.kind].toLabel}
            text={text}
            locked={locked}
            onChange={(changes) => setReview({ ...review, text: { ...text, ...changes } })}
          />
          <div data-cui-slot="draft-actions">
            <button
              data-cui-slot="draft-dismiss"
              type="button"
              disabled={locked}
              onClick={() => reply("dismiss")}
            >
              {DISMISS_LABEL}
            </button>
            <button
              data-cui-slot="draft-send"
              type="button"
              disabled={locked || isBlank(text.to) || isBlank(text.body)}
              onClick={() => reply("send")}
            >
              {props.sendLabel}
            </button>
          </div>
          <p data-cui-slot="draft-note">{EDIT_NOTE}</p>
        </>
      ) : null}
    </section>
  );
});

const isBlank = (text: string) => text.trim() === "";

const isSameText = (one: DraftText, other: DraftText) =>
  one.to === other.to && one.subject === other.subject && one.body === other.body;

const toRecordTitle = ({ to, subject = "" }: DraftText) => (isBlank(subject) ? to : subject);

const toOneLine = (text: string) => text.replaceAll(/\r\n?|\n/g, " ");

function toAgentText({ kind, to, subject = "", body }: DraftProps): DraftText {
  const text = { to: toOneLine(to), body: body.replaceAll(/\r\n?/g, "\n") };
  return kind === "email" ? { ...text, subject: toOneLine(subject) } : text;
}

function repeatsSentText(agentText: DraftText, { agentText: previous, answer }: Review) {
  return (
    answer?.event === "send" &&
    (["to", "subject", "body"] as const).every(
      (name) =>
        agentText[name] === previous[name] || agentText[name]?.trim() === answer.text[name]?.trim(),
    )
  );
}

function followAgent(review: Review | undefined, props: DraftProps): Review {
  const { status } = props;
  const agentText = toAgentText(props);
  if (review === undefined) {
    return { status, agentText, text: agentText, answer: undefined };
  }
  const isNewText = !isSameText(agentText, review.agentText);
  if (!isNewText && status === review.status) {
    return review;
  }
  const isReopened = status === "pending" && review.status !== "pending";
  const isResultOfSend = status !== "pending" && isWaitingAfterSend(review);
  const isNewDraft = isNewText && (isReopened || !repeatsSentText(agentText, review));
  const isAnswerOver = isReopened || (isNewDraft && !isResultOfSend);
  return {
    status,
    agentText,
    text: isNewDraft ? agentText : review.text,
    answer: isAnswerOver ? undefined : review.answer,
  };
}

const isWaitingAfterSend = ({ status, answer }: Review) =>
  status === "pending" && answer?.event === "send";

interface DraftPaperProps {
  toLabel: string;
  text: DraftText;
  locked: boolean;
  onChange: (changes: Partial<DraftText>) => void;
}

function DraftPaper({ toLabel, text, locked, onChange }: DraftPaperProps) {
  return (
    <div data-cui-slot="draft-paper">
      <DraftLine
        label={toLabel}
        value={text.to}
        locked={locked}
        onChange={(to) => onChange({ to })}
      />
      {text.subject === undefined ? null : (
        <DraftLine
          label="Subject"
          value={text.subject}
          locked={locked}
          onChange={(subject) => onChange({ subject })}
        />
      )}
      <DraftBody value={text.body} locked={locked} onChange={(body) => onChange({ body })} />
    </div>
  );
}

interface EditableTextProps {
  value: string;
  locked: boolean;
  onChange: (value: string) => void;
}

function DraftLine({ label, value, locked, onChange }: EditableTextProps & { label: string }) {
  const id = useId();
  const keepOneLine = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
    }
  };
  return (
    <div data-cui-slot="draft-line">
      <label data-cui-slot="draft-label" htmlFor={id}>
        {label}
      </label>
      <div data-cui-slot="draft-field">
        <span data-cui-slot="draft-field-size" aria-hidden="true">{`${value} `}</span>
        <textarea
          data-cui-slot="draft-input"
          id={id}
          rows={1}
          value={value}
          readOnly={locked}
          onKeyDown={keepOneLine}
          onChange={(event) => onChange(toOneLine(event.target.value))}
        />
      </div>
    </div>
  );
}

function DraftBody({ value, locked, onChange }: EditableTextProps) {
  return (
    <div data-cui-slot="draft-field">
      <span data-cui-slot="draft-field-size" aria-hidden="true">{`${value} `}</span>
      <textarea
        data-cui-slot="draft-input"
        aria-label="Body"
        rows={1}
        value={value}
        readOnly={locked}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function DraftPlaceholder() {
  return (
    <section
      data-cui-slot="draft"
      data-cui-state="streaming"
      aria-busy="true"
      aria-label={LOADING_LABEL}
    >
      <div data-cui-slot="draft-placeholder-kind" />
      <div data-cui-slot="draft-placeholder-title" />
      <div data-cui-slot="draft-paper">
        <div data-cui-slot="draft-placeholder-line" />
        <div data-cui-slot="draft-placeholder-line" />
        <div data-cui-slot="draft-placeholder-line" />
      </div>
    </section>
  );
}
