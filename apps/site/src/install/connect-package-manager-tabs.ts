const STORAGE_KEY = "cui-package-manager";

function readStoredManager(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeManager(manager: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, manager);
  } catch {
    return;
  }
}

const readManager = (tab: HTMLElement) => tab.dataset["manager"] ?? "";

function select(tabs: HTMLElement[], manager: string): void {
  for (const tab of tabs) {
    const selected = readManager(tab) === manager;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
    panel?.toggleAttribute("hidden", !selected);
  }
}

function findNextIndex(key: string, index: number, count: number): number | undefined {
  switch (key) {
    case "ArrowRight":
      return (index + 1) % count;
    case "ArrowLeft":
      return (index - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return undefined;
  }
}

export function connectPackageManagerTabs(): void {
  const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"][data-manager]')];

  const choose = (manager: string) => {
    select(tabs, manager);
    storeManager(manager);
  };

  for (const list of new Set(tabs.map((tab) => tab.parentElement))) {
    const siblings = tabs.filter((tab) => tab.parentElement === list);
    for (const [index, tab] of siblings.entries()) {
      tab.addEventListener("click", () => choose(readManager(tab)));
      tab.addEventListener("keydown", (event) => {
        const next = siblings[findNextIndex(event.key, index, siblings.length) ?? -1];
        if (next) {
          event.preventDefault();
          choose(readManager(next));
          next.focus();
        }
      });
    }
  }

  const stored = readStoredManager();
  if (stored !== null && tabs.some((tab) => readManager(tab) === stored)) {
    select(tabs, stored);
  }
}
