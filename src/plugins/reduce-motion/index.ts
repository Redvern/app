import type { Plugin } from "../../api/types";

export default {
  id: "reduce-motion", name: "Reduce motion", description: "Stops animations and smooth scrolling.",
  version: "1.0.0", author: "redvern", tags: ["Look", "Utility"],
  enabledByDefault: false,
  start({ resources }) {
    return resources.style(`
      *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important;
        transition-duration: .01ms !important; scroll-behavior: auto !important; }
    `);
  }
} satisfies Plugin;
