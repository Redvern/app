import type { Plugin } from "../../api/types";

export default {
  id: "spoiler-style", name: "Spoiler styling", description: "Make concealed spoiler text easier to spot and reveal deliberately.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Appearance"], enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      [data-message-content] [data-spoiler], [data-message-content] .spoiler { border-radius: 3px; background: #555 !important; color: transparent !important; cursor: pointer; transition: color .15s ease; }
      [data-message-content] [data-spoiler]:hover, [data-message-content] .spoiler:hover { color: inherit !important; }
    `);
  }
} satisfies Plugin;
