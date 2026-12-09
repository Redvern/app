import type { Plugin } from "../../api/types";

export default {
  id: "profile-links",
  name: "Profile links",
  description: "Right-click a user to copy their ID or open their profile in your browser.",
  version: "1.0.0",
  author: "jewckle",
  tags: ["Chat", "Utility"],
  enabledByDefault: false,
  settings: {
    copy: { label: "Add \"Copy user ID\"", default: true },
    browser: { label: "Add \"Open profile in browser\"", default: true },
    base: { label: "Profile address", default: "https://flackle.com/app/users/" }
  },
  start({ settings, resources, api }) {
    const selector = "[data-user-card-trigger]";
    const userId = (node: HTMLElement): string => node.getAttribute("data-user-card-trigger") ?? "";
    if (settings.copy === true) {
      api.contextMenu({
        id: "copy-user-id",
        label: "Copy user ID",
        selector,
        matches: node => userId(node).length > 0,
        async run(node) {
          const id = userId(node);
          await navigator.clipboard.writeText(id);
          api.notify(`Copied user ID ${id}.`);
        }
      });
    }
    if (settings.browser === true) {
      api.contextMenu({
        id: "open-user-profile",
        label: "Open profile in browser",
        selector,
        matches: node => userId(node).length > 0,
        async run(node) {
          const id = userId(node);
          await resources.openUri(String(settings.base) + id);
        }
      });
    }
  }
} satisfies Plugin;
