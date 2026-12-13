import type { Plugin } from "../../api/types";

export default {
  id: "copy-message", name: "Copy message text", description: "Adds a context menu action to copy a message's plain text.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api }) {
    api.contextMenu({
      id: "copy-message-text",
      label: "Copy message text",
      icon: "css",
      selector: "[data-message-id]",
      matches: row => Boolean(row.dataset.messageId),
      async run(row) {
        const text = [...row.querySelectorAll<HTMLElement>("[data-message-content] p")]
          .map(part => part.innerText || part.textContent || "")
          .join("\n")
          .trim();
        if (!text) return api.notify("This message has no text to copy.", "error");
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
