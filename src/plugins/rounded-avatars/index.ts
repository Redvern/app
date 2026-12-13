import type { Plugin } from "../../api/types";

export default {
  id: "rounded-avatars", name: "Rounded avatars", description: "Gives avatars in the conversation a softer, rounded shape.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`[data-message-id] :is(img, [class*="avatar"], [class*="Avatar"]) { border-radius: 34% !important; }`);
  }
} satisfies Plugin;
