import type { Plugin } from "../../api/types";

export default {
  id: "message-font-size", name: "Message font size", description: "Set the size of message text to suit your screen.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Accessibility"], enabledByDefault: false,
  settings: { size: { label: "Message text size in pixels", default: 16, min: 12, max: 24 } },
  start({ settings, resources }) {
    const size = Math.max(12, Math.min(24, Number(settings.size) || 16));
    return resources.style(`[data-message-content] { font-size: ${size}px !important; } [data-message-content] p { font-size: inherit !important; line-height: 1.5 !important; }`);
  }
} satisfies Plugin;
