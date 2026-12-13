import type { Plugin } from "../../api/types";

export default {
  id: "copy-message-link", name: "Copy message link", description: "Copy a link that opens the current chat at a selected message.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Utility"], enabledByDefault: false,
  start({ api }) {
    api.contextMenu({ id: "copy-message-link", label: "Copy message link", selector: "[data-message-id]", icon: "external",
      matches: node => /^\d+$/.test(node.dataset.messageId ?? ""),
      async run(node) {
        const url = new URL(location.href);
        url.hash = `message-${node.dataset.messageId}`;
        await navigator.clipboard.writeText(url.toString());
        api.notify("Message link copied.");
      }
    });
  }
} satisfies Plugin;
