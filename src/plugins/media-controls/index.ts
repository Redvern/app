import type { Plugin } from "../../api/types";

export default {
  id: "media-controls", name: "Media controls", description: "Show native controls on videos embedded in chat.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Media"], enabledByDefault: false,
  start({ api }) {
    api.observe("[data-message-content] video", element => {
      if (!(element instanceof HTMLVideoElement)) return;
      const video = element;
      const previous = video.controls;
      video.controls = true;
      return () => { video.controls = previous; };
    });
  }
} satisfies Plugin;
