import type { Plugin } from "../../api/types";

export default {
  id: "composer-counter", name: "Composer character count", description: "Show a live character count while writing a message.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Utility"], enabledByDefault: false,
  start({ api }) {
    api.observe("[data-chat-compose] [contenteditable='true'], [data-chat-compose] textarea", input => {
      const count = document.createElement("span");
      count.dataset.fmRoot = "";
      count.className = "fm-character-count";
      count.setAttribute("aria-live", "polite");
      count.style.cssText = "position:absolute;right:12px;bottom:8px;z-index:3;font-size:11px;opacity:.6;pointer-events:none";
      const host = input.closest<HTMLElement>("[data-chat-compose]");
      if (!host) return;
      const previousPosition = host.style.position;
      if (!previousPosition) host.style.position = "relative";
      host.append(count);
      const update = (): void => {
        const text = input instanceof HTMLTextAreaElement ? input.value : input.innerText;
        count.textContent = `${text.length} characters`;
      };
      input.addEventListener("input", update);
      const observer = new MutationObserver(update);
      observer.observe(input, { childList: true, subtree: true, characterData: true });
      update();
      return () => {
        observer.disconnect();
        input.removeEventListener("input", update);
        count.remove();
        if (!previousPosition) host.style.removeProperty("position");
      };
    });
  }
} satisfies Plugin;
