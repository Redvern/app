import type { Plugin } from "../../api/types";

export default {
  id: "blur-media", name: "Blur media", description: "Blurs images and video in messages until the pointer is over them.",
  version: "1.0.0", author: "redvern", tags: ["Privacy", "Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      [data-message-id] :is(img, video) { filter: blur(10px) !important; transition: filter .15s ease !important; }
      [data-message-id] :is(img, video):hover { filter: none !important; }
    `);
  }
} satisfies Plugin;
