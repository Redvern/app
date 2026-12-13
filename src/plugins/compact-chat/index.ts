import type { Plugin } from "../../api/types";

export default {
  id: "compact-chat", name: "Compact chat", description: "Tighter message rows, so more conversation fits on screen.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      [data-message-id] { padding-top: 2px !important; padding-bottom: 2px !important; }
      [data-message-id] p { line-height: 1.35 !important; }
    `);
  }
} satisfies Plugin;
