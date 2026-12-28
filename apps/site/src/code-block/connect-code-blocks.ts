import {
  COPY_OUTCOME_DURATION,
  COPY_OUTCOME_LABELS,
  type CopyOutcome,
  copyText,
} from "../copy-outcome.ts";

function connectCopyButton(button: HTMLButtonElement, status: Element, code: Element): void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (outcome: CopyOutcome) => {
    button.dataset["outcome"] = outcome;
    status.textContent = outcome === "idle" ? "" : COPY_OUTCOME_LABELS[outcome];
  };

  const copy = async () => {
    const outcome = await copyText(code.textContent);
    clearTimeout(timer);
    show(outcome);
    timer = setTimeout(() => show("idle"), COPY_OUTCOME_DURATION);
  };

  button.addEventListener("click", () => void copy());
}

function fadeHiddenEnd(scroller: HTMLElement): void {
  const update = () => {
    const hiddenWidth = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft;
    scroller.toggleAttribute("data-fade", hiddenWidth > 1);
  };

  scroller.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(scroller);
}

export function connectCodeBlocks(): void {
  for (const block of document.querySelectorAll(".code-block")) {
    const button = block.querySelector("button");
    const status = block.querySelector(".code-block-status");
    const scroller = block.querySelector("pre");
    const code = block.querySelector("code");
    if (button && status && scroller && code) {
      connectCopyButton(button, status, code);
      fadeHiddenEnd(scroller);
    }
  }
}
