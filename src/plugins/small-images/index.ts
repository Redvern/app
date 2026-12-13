import type { Plugin } from "../../api/types";

export default {
  id: "small-images", name: "Smaller images", description: "Caps image and video size in messages.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      [data-message-id] :is(img, video):not([class*="avatar"]) { max-width: 260px !important; max-height: 180px !important;
        width: auto !important; height: auto !important; border-radius: 6px; }
    `);
  }
} satisfies Plugin;
