import type { Plugin } from "../../api/types";

export default {
  id: "message-dividers", name: "Message dividers", description: "Draws a faint line between messages.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] { border-top: 1px solid color-mix(in srgb, var(--ui-text-muted, #b0948f) 18%, transparent) !important; }`);
  }
} satisfies Plugin;
