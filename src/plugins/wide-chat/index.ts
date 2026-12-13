import type { Plugin } from "../../api/types";

export default {
  id: "wide-chat", name: "Wide message column", description: "Use more of the available chat width for long messages.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Appearance"], enabledByDefault: false,
  settings: { width: { label: "Maximum message width in pixels", default: 1100, min: 600, max: 1800 } },
  start({ settings, resources }) {
    const width = Math.max(600, Math.min(1800, Number(settings.width) || 1100));
    return resources.style(`[data-message-content] { max-width: min(100%, ${width}px) !important; }`);
  }
} satisfies Plugin;
