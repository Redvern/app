import type { Plugin } from "../../api/types";
import { readStore, writeStore } from "../helpers";

const KEY = "jw.focus-mode";
const BUTTON = "jw-focus-button";

export default {
  id: "focus-mode", name: "Focus mode", description: "One switch hides unread dots and typing indicators.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ resources }) {
    let on = readStore<boolean>(KEY, false);
    const button = document.createElement("button");
    button.type = "button";
    button.className = BUTTON;
    button.dataset.fmRoot = "";
    button.setAttribute("aria-pressed", String(on));
    const apply = (): void => {
      document.body.toggleAttribute("data-jw-focus", on);
      button.setAttribute("aria-pressed", String(on));
      button.textContent = on ? "Focus on" : "Focus";
      writeStore(KEY, on);
    };
    button.addEventListener("click", () => {
      on = !on;
      apply();
    });
    resources.style(`
      .${BUTTON} { position: fixed; right: 16px; bottom: 96px; z-index: 2147481000; padding: 8px 13px; border-radius: 999px;
        border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14)); background: var(--ui-layer-raised, #1d080b);
        color: var(--ui-text-secondary, #d6b8b2); font: 600 12px/1 "Inter Tight", sans-serif; cursor: pointer; }
      .${BUTTON}:hover { color: #fff; border-color: var(--ui-text-accent, #ff4a44); }
      .${BUTTON}[aria-pressed="true"] { color: #fff; background: var(--ui-text-accent, #ff4a44); border-color: var(--ui-text-accent, #ff4a44); }
      body[data-jw-focus] [class*="Unread"], body[data-jw-focus] [class*="unread"],
      body[data-jw-focus] [class*="Typing"], body[data-jw-focus] [class*="typing"] { display: none !important; }
    `);
    document.body.append(button);
    apply();
    resources.add(() => {
      button.remove();
      document.body.removeAttribute("data-jw-focus");
    });
  }
} satisfies Plugin;
