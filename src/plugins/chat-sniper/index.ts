import type { Plugin } from "../../api/types";
import { readRow, type MessageInfo } from "../helpers";

interface Gone extends MessageInfo {
  index: number;
  height: number;
  parent: HTMLElement;
  clone: HTMLElement;
}

export default {
  id: "chat-sniper",
  name: "Chat sniper",
  description: "Keeps deleted messages in the chat, in red, so you can still read them.",
  version: "2.1.0",
  author: "jewckle",
  tags: ["Chat", "Privacy"],
  enabledByDefault: false,
  settings: {
    limit: { label: "Messages to keep", default: 12 },
    notices: { label: "Also show a notice", default: false }
  },
  start({ settings, resources, api }) {
    const limit = Math.max(1, Math.min(50, Number(settings.limit) || 12));
    const known = new Map<string, MessageInfo>();
    const ghosts: Gone[] = [];
    let quietUntil = 0;

    resources.style(`
      [data-jw-ghost] { pointer-events: none !important; background: rgba(248, 113, 113, .06) !important; }
      [data-jw-ghost] > div { border-left-color: #f87171 !important; }
      [data-jw-ghost] p, [data-jw-ghost] [class*="text-white"] { color: #f87171 !important; }
      [data-jw-ghost] [data-jw-ghost-tag] { margin-left: 6px; padding: 0 5px; border-radius: 4px; font-size: 10px; font-weight: 700;
        letter-spacing: .04em; text-transform: uppercase; color: #fca5a5; background: rgba(248, 113, 113, .16); }
    `);

    const remember = (row: HTMLElement): void => {
      if (row.hasAttribute("data-jw-ghost")) return;
      const info = readRow(row);
      if (!info.id || !info.text) return;
      known.set(info.id, info);
    };

    api.observe("[data-message-id]", row => {
      remember(row);
      return () => undefined;
    });
    for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) remember(row);

    const restore = (): void => {
      for (const ghost of ghosts) {
        for (const child of ghost.parent.children) {
          if (!(child instanceof HTMLElement) || !child.dataset.jwBase) continue;
          child.style.transform = child.dataset.jwBase;
          delete child.dataset.jwBase;
        }
      }
    };

    const layout = (): void => {
      restore();
      for (const ghost of ghosts) {
        const extra = ghosts.filter(other => other.index < ghost.index).reduce((sum, other) => sum + other.height, 0);
        for (const child of ghost.parent.children) {
          if (!(child instanceof HTMLElement) || child === ghost.clone) continue;
          const index = Number(child.getAttribute("data-index"));
          if (!Number.isFinite(index) || index <= ghost.index) continue;
          if (!child.dataset.jwBase) child.dataset.jwBase = child.style.transform;
          const match = child.dataset.jwBase.match(/translateY\((-?[\d.]+)px\)/);
          const base = match ? Number(match[1]) : 0;
          child.style.transform = `translateY(${base + ghost.height + extra}px)`;
        }
      }
    };

    const drop = (ghost: Gone): void => {
      ghost.clone.remove();
      const index = ghosts.indexOf(ghost);
      if (index >= 0) ghosts.splice(index, 1);
      layout();
    };
    const clearAll = (): void => {
      while (ghosts.length) {
        const first = ghosts[0];
        if (!first) break;
        drop(first);
      }
    };

    const insert = (parent: HTMLElement, node: HTMLElement): void => {
      const id = node.dataset.messageId ?? "";
      const info = known.get(id);
      if (!info || ghosts.some(entry => entry.id === id && entry.clone.isConnected)) return;
      if (Date.now() < quietUntil) return;
      if (!parent.isConnected) return;
      const clone = node.cloneNode(true) as HTMLElement;
      clone.dataset.jwGhost = "1";
      clone.removeAttribute("data-animate-on-hover");
      const tag = document.createElement("span");
      tag.setAttribute("data-jw-ghost-tag", "1");
      tag.textContent = "deleted";
      const time = clone.querySelector<HTMLElement>("span.text-xs") ?? clone.querySelector<HTMLElement>("span");
      (time?.parentElement ?? clone).append(tag);
      parent.append(clone);
      const index = Number(node.getAttribute("data-index") ?? "0");
      ghosts.push({
        ...info,
        index: Number.isFinite(index) ? index : 0,
        height: clone.getBoundingClientRect().height || 32,
        parent,
        clone
      });
      layout();
      while (ghosts.length > limit) {
        const oldest = ghosts[0];
        if (!oldest) break;
        drop(oldest);
      }
      if (settings.notices === true) api.notify(`${info.author || "Someone"}: ${info.text.slice(0, 80)}${info.text.length > 80 ? "…" : ""}`, "info", { duration: 8000 });
    };

    const mutations = new MutationObserver(records => {
      const removed: { node: HTMLElement; parent: HTMLElement }[] = [];
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (!(node instanceof HTMLElement) || node.hasAttribute("data-jw-ghost")) continue;
          if (!(record.target instanceof HTMLElement)) continue;
          if (node.matches("[data-message-id]")) removed.push({ node, parent: record.target });
          else for (const row of node.querySelectorAll<HTMLElement>("[data-message-id]:not([data-jw-ghost])")) removed.push({ node: row, parent: record.target });
        }
      }
      if (removed.length > 2) return;
      for (const entry of removed) {
        const id = entry.node.dataset.messageId ?? "";
        if (!id) continue;
        remember(entry.node);
        window.setTimeout(() => {
          if (document.querySelector(`[data-message-id="${CSS.escape(id)}"]:not([data-jw-ghost])`)) return;
          insert(entry.parent, entry.node);
        }, 500);
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    const route = (): void => {
      quietUntil = Date.now() + 1500;
      known.clear();
      clearAll();
    };
    api.onRoute(route);

    resources.add(() => {
      mutations.disconnect();
      clearAll();
    });
  }
} satisfies Plugin;
