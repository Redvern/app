import type { Plugin } from "../../api/types";

export default {
  id: "hover-highlight", name: "Hover highlight", description: "Tints a message row when the pointer is over it.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id]:hover { background: color-mix(in srgb, var(--ui-text-accent, #ff4a44) 7%, transparent) !important; }`);
  }
} satisfies Plugin;
