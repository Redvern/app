import type { Plugin } from "../../api/types";
import { readRow } from "../helpers";

export default {
  id: "copy-quote", name: "Copy as quote", description: "Copies a message as a block quote with its author.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api }) {
    api.contextMenu({
      id: "copy-message-quote",
      label: "Copy as quote",
      selector: "[data-message-id]",
      matches: row => Boolean(row.dataset.messageId),
      async run(row) {
        const info = readRow(row);
        if (!info.text) return;
        const head = info.time ? `> **${info.author || "unknown"}** — ${info.time}` : `> **${info.author || "unknown"}**`;
        const quote = `${head}\n> ${info.text.replace(/\n/g, "\n> ")}`;
        try {
          await navigator.clipboard.writeText(quote);
          api.notify("Quote copied.");
        } catch {
          api.notify("Could not copy the quote.", "error");
        }
      }
    });
  }
} satisfies Plugin;
