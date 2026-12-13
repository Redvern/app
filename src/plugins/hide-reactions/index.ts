import type { Plugin } from "../../api/types";

export default {
  id: "hide-reactions", name: "Hide reactions", description: "Hides reaction pills under messages.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] :is([class*="reaction" i], [class*="Reaction" i]) { display: none !important; }`);
  }
} satisfies Plugin;
