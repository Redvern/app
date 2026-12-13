import type { Plugin } from "../../api/types";

export default {
  id: "underline-links", name: "Underlined links", description: "Links in messages get an underline.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] a { text-decoration: underline !important; text-underline-offset: 2px; }`);
  }
} satisfies Plugin;
