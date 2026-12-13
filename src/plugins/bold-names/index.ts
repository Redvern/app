import type { Plugin } from "../../api/types";

export default {
  id: "bold-names", name: "Bold names", description: "Makes message author names heavier.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] [class*="author"], [data-message-id] [class*="username"] { font-weight: 800 !important; }`);
  }
} satisfies Plugin;
