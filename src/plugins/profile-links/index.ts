import type { Plugin } from "../../api/types";

interface Member {
  user?: {
    id?: string;
    username?: string;
  };
}

export default {
  id: "profile-links",
  name: "Profile links",
  description: "Right-click a user to copy their ID or open their profile in your browser.",
  version: "1.1.0",
  author: "jewckle",
  tags: ["Chat", "Utility"],
  enabledByDefault: false,
  settings: {
    copy: { label: "Add \"Copy user ID\"", default: true },
    browser: { label: "Add \"Open profile in browser\"", default: true },
    base: { label: "Profile address", default: "https://flackle.com/u/" }
  },
  start({ settings, resources, api }) {
    const selector = "[data-user-card-trigger]";
    const userId = (node: HTMLElement): string => node.getAttribute("data-user-card-trigger") ?? "";
    const names = new Map<string, string>();

    const read = async (path: string): Promise<unknown> => {
      const response = await fetch(path, {
        credentials: "include",
        headers: { accept: "application/json" }
      });
      return response.ok ? response.json() : null;
    };

    const usernameOf = async (id: string): Promise<string | null> => {
      const cached = names.get(id);
      if (cached) return cached;
      const server = location.pathname.match(/^\/app\/channels\/(\d+)/)?.[1];
      if (server) {
        const member = (await read(`/api/servers/${server}/members/${encodeURIComponent(id)}`)) as Member | null;
        const name = member?.user?.username;
        if (name) {
          names.set(id, name);
          return name;
        }
      }
      const conversations = (await read("/api/conversations")) as { members?: Member[] }[] | null;
      for (const conversation of conversations ?? []) {
        for (const member of conversation.members ?? []) {
          const name = member.user?.username;
          if (member.user?.id === id && name) {
            names.set(id, name);
            return name;
          }
        }
      }
      return null;
    };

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
          const base = String(settings.base || "https://flackle.com/u/").replace(/\/+$/, "");
          let username: string | null = null;
          try {
            username = await usernameOf(id);
          } catch (error) {
            api.notify(error instanceof Error ? error.message : String(error), "error");
            return;
          }
          if (!username) {
            api.notify("Could not find that user's username.", "error");
            return;
          }
          await resources.openUri(`${base}/${encodeURIComponent(username)}`);
        }
      });
    }
  }
} satisfies Plugin;
