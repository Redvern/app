import type { Plugin } from "../../api/types";

export default {
  id: "hide-typing", name: "Hide typing", description: "Hides typing indicators in channels and direct messages.",
  version: "1.0.0", author: "redvern", tags: ["Look"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`:is([class*="typing" i], [class*="Typing" i]) { display: none !important; }`);
  }
} satisfies Plugin;
