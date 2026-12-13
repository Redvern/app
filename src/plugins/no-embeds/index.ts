import type { Plugin } from "../../api/types";

export default {
  id: "no-embeds", name: "Hide embeds", description: "Hides link previews and embeds under messages.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] :is([class*="embed" i], [class*="preview" i], iframe) { display: none !important; }`);
  }
} satisfies Plugin;
