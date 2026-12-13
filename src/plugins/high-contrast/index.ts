import type { Plugin } from "../../api/types";

export default {
  id: "high-contrast", name: "High contrast", description: "Brighter text and clearer borders for dim screens.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      :root { --ui-text-primary: #ffffff !important; --ui-text-secondary: #f4e9e6 !important;
        --ui-text-muted: #dcc9c4 !important; --ui-chrome-border: rgba(255,255,255,.32) !important; }
      [data-message-id] { color: var(--ui-text-primary) !important; }
    `);
  }
} satisfies Plugin;
