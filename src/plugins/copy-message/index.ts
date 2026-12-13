import type { Plugin } from "../../api/types";

export default {
  id: "copy-message", name: "Copy message text", description: "Adds Copy text to the message menu.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api }) {
    api.contextMenu({
      id: "copy-message-text",
      label: "Copy text",
      selector: "[data-message-id]",
      matches: row => Boolean(row.dataset.messageId),
      async run(row) {
        const text = (row.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          api.notify("Message text copied.");
        } catch {
          api.notify("Could not copy the message.", "error");
        }
      }
    });
  }
} satisfies Plugin;
