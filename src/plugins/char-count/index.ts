import type { Plugin } from "../../api/types";

export default {
  id: "char-count", name: "Character count", description: "Shows how many characters are in the composer.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api, resources }) {
    resources.style(`
      .jw-char-count { position: absolute; top: 4px; right: 10px; z-index: 2; padding: 1px 5px; border-radius: 5px;
        background: var(--ui-layer-raised, #1d080b); color: var(--ui-text-muted, #b0948f);
        font: 600 10px/1.4 "Inter Tight", sans-serif; pointer-events: none; }
      .jw-char-count[hidden] { display: none; }
    `);
    api.observe("[data-chat-compose]", compose => {
      const input = compose.querySelector<HTMLElement>(".rich-composer-input, [contenteditable='true'], textarea");
      if (!input) return;
      const moved = getComputedStyle(compose).position === "static";
      if (moved) compose.style.position = "relative";
      const counter = document.createElement("span");
      counter.className = "jw-char-count";
      counter.dataset.fmRoot = "";
      counter.title = "Characters in this message";
      const read = (): void => {
        const text = input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement ? input.value : input.textContent ?? "";
        const length = text.replace(/\s/g, "").length;
        counter.textContent = length.toLocaleString();
        counter.hidden = length === 0;
      };
      input.addEventListener("input", read);
      read();
      compose.append(counter);
      return () => {
        input.removeEventListener("input", read);
        counter.remove();
        if (moved) compose.style.position = "";
      };
    });
  }
} satisfies Plugin;
