import type { Plugin } from "../../api/types";

export default {
  id: "copy-id", name: "Copy message ID", description: "Adds Copy message ID to the message menu.",
  version: "1.0.0", author: "redvern", tags: ["Utility"],
  enabledByDefault: false,
  start({ api }) {
    api.contextMenu({
      id: "copy-message-id",
      label: "Copy message ID",
      selector: "[data-message-id]",
      matches: row => Boolean(row.dataset.messageId),
      async run(row) {
        const id = row.dataset.messageId ?? "";
        if (!id) return;
        try {
          await navigator.clipboard.writeText(id);
          api.notify("Message ID copied.");
        } catch {
          api.notify("Could not copy the message ID.", "error");
        }
      }
    });
  }
} satisfies Plugin;
