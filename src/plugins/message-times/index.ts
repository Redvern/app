import type { Plugin } from "../../api/types";
import { ago, parseTime, readRow } from "../helpers";

export default {
  id: "message-times",
  name: "Message times",
  description: "Hover a message to see when it was sent, and how long ago that was.",
  version: "1.0.0",
  author: "jewckle",
  tags: ["Chat"],
  enabledByDefault: false,
  settings: {
    relative: { label: "Add how long ago", default: true }
  },
  start({ settings, resources, api }) {
    const decorate = (row: HTMLElement): void => {
      const when = parseTime(readRow(row).time);
      if (!when) return;
      const exact = when.toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
      row.title = settings.relative === true ? `${exact} (${ago(when)})` : exact;
      row.dataset.jwSent = when.toISOString();
    };
    api.observe("[data-message-id]", row => {
      decorate(row);
      return () => {
        row.removeAttribute("title");
        delete row.dataset.jwSent;
      };
    });
    for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) decorate(row);
    resources.add(() => {
      for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) {
        row.removeAttribute("title");
        delete row.dataset.jwSent;
      }
    });
  }
} satisfies Plugin;
