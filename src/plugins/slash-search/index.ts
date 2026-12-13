import type { Plugin } from "../../api/types";

const editable = (node: EventTarget | null): boolean => {
  if (!(node instanceof HTMLElement)) return false;
  return node.isContentEditable || node.tagName === "INPUT" || node.tagName === "TEXTAREA" || Boolean(node.closest("[contenteditable='true']"));
};

const field = (): HTMLInputElement | null =>
  document.querySelector<HTMLInputElement>('input[placeholder*="search" i], input[type="search"], [role="search"] input');

export default {
  id: "slash-search", name: "Slash to search", description: "Press / anywhere outside the composer to open search.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ resources }) {
    let timer = 0;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || editable(event.target)) return;
      event.preventDefault();
      const direct = field();
      if (direct) {
        direct.focus();
        direct.select();
        return;
      }
      document.querySelector<HTMLElement>('[aria-label*="search" i], [data-tooltip*="search" i]')?.click();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => field()?.focus(), 180);
    };
    document.addEventListener("keydown", onKey, true);
    resources.add(() => {
      document.removeEventListener("keydown", onKey, true);
      window.clearTimeout(timer);
    });
  }
} satisfies Plugin;
