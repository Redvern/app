import type { Plugin } from "../../api/types";
import { readRow, type MessageInfo } from "../helpers";

interface Gone extends MessageInfo {
  channel: string;
  at: number;
}

export default {
  id: "chat-sniper",
  name: "Chat sniper",
  description: "Keeps a copy of messages that vanish, so a deleted message is still there for you.",
  version: "1.0.0",
  author: "jewckle",
  tags: ["Chat", "Privacy"],
  enabledByDefault: false,
  settings: {
    panel: { label: "Show the deleted messages panel", default: true },
    limit: { label: "Messages to keep", default: 8 },
    notices: { label: "Show a notice when a message goes", default: true }
  },
  start({ settings, resources, api }) {
    const limit = Math.max(1, Math.min(50, Number(settings.limit) || 8));
    const known = new Map<string, MessageInfo>();
    const visible = new Set<string>();
    const gone: Gone[] = [];
    let panel: HTMLElement | undefined;
    let list: HTMLElement | undefined;

    resources.style(`
      #jw-sniper { position: fixed; right: 16px; bottom: 140px; width: 280px; z-index: 2147483000; border-radius: 12px;
        background: rgba(20,20,24,.96); border: 1px solid rgba(255,255,255,.12); box-shadow: 0 10px 30px rgba(0,0,0,.5);
        font-size: 12px; color: #e5e5e5; overflow: hidden; }
      #jw-sniper header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px;
        background: rgba(255,255,255,.05); font-weight: 600; font-size: 11px; letter-spacing: .02em; text-transform: uppercase; color: #a3a3a3; }
      #jw-sniper header button { background: none; border: 0; color: #a3a3a3; cursor: pointer; font-size: 12px; padding: 2px 4px; }
      #jw-sniper header button:hover { color: #fff; }
      #jw-sniper .jw-items { max-height: 220px; overflow: auto; }
      #jw-sniper article { padding: 7px 10px; border-top: 1px solid rgba(255,255,255,.07); }
      #jw-sniper article b { color: #fca5a5; font-size: 11px; }
      #jw-sniper article p { margin: 2px 0 0; color: #e5e5e5; word-break: break-word; }
      #jw-sniper article small { color: #737373; font-size: 10px; }
    `);

    const render = (): void => {
      if (!resources || !settings.panel) return;
      if (!gone.length) {
        panel?.remove();
        panel = undefined;
        return;
      }
      if (!panel) {
        panel = document.createElement("section");
        panel.id = "jw-sniper";
        panel.dataset.fmRoot = "1";
        const header = document.createElement("header");
        const title = document.createElement("span");
        title.textContent = "Deleted messages";
        const close = document.createElement("button");
        close.type = "button";
        close.textContent = "hide";
        close.addEventListener("click", () => {
          panel?.remove();
          panel = undefined;
        });
        header.append(title, close);
        list = document.createElement("div");
        list.className = "jw-items";
        panel.append(header, list);
        document.body.append(panel);
      }
      list?.replaceChildren(...gone.slice(0, limit).map(entry => {
        const item = document.createElement("article");
        const author = document.createElement("b");
        author.textContent = entry.author || "unknown";
        const text = document.createElement("p");
        text.textContent = entry.text.length > 160 ? `${entry.text.slice(0, 160)}…` : entry.text;
        const meta = document.createElement("small");
        meta.textContent = entry.time || new Date(entry.at).toLocaleTimeString();
        item.append(author, text, meta);
        return item;
      }));
    };

    const remember = (row: HTMLElement): void => {
      const info = readRow(row);
      if (!info.id || !info.text) return;
      known.set(info.id, info);
    };

    api.observe("[data-message-id]", row => {
      remember(row);
      return () => undefined;
    });
    for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) remember(row);

    const onScreen = (): void => {
      visible.clear();
      for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom > 40 && rect.top < window.innerHeight - 60 && rect.height > 0) visible.add(row.dataset.messageId ?? "");
      }
    };
    onScreen();
    let lastScroll = Date.now();
    const markScroll = (): void => {
      lastScroll = Date.now();
      onScreen();
    };
    window.addEventListener("scroll", markScroll, true);
    window.addEventListener("wheel", () => { lastScroll = Date.now(); }, { capture: true, passive: true });

    let quietUntil = 0;
    const watcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const row = entry.target as HTMLElement;
        if (entry.isIntersecting) visible.add(row.dataset.messageId ?? "");
        else visible.delete(row.dataset.messageId ?? "");
      }
    }, { threshold: 0 });
    for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) watcher.observe(row);

    const follow = (row: HTMLElement): void => {
      watcher.observe(row);
    };
    api.observe("[data-message-id]", row => {
      follow(row);
      return () => watcher.unobserve(row);
    });

    const route = (): void => {
      quietUntil = Date.now() + 1500;
      known.clear();
      visible.clear();
      gone.length = 0;
      panel?.remove();
      panel = undefined;
      window.setTimeout(onScreen, 600);
    };
    api.onRoute(route);
    resources.add(() => watcher.disconnect());

    const goneAway = (id: string): void => {
      const info = known.get(id);
      if (!info) return;
      window.setTimeout(() => {
        if (Date.now() < quietUntil || Date.now() - lastScroll < 800) return;
        if (document.querySelector(`[data-message-id="${CSS.escape(id)}"]`)) return;
        if (gone.some(entry => entry.id === id)) return;
        gone.unshift({ ...info, channel: location.pathname, at: Date.now() });
        gone.splice(limit);
        render();
        if (settings.notices === true) api.notify(`${info.author || "Someone"}: ${info.text.slice(0, 80)}${info.text.length > 80 ? "…" : ""}`, "info", { duration: 8000 });
      }, 900);
    };

    const mutations = new MutationObserver(records => {
      const removed: HTMLElement[] = [];
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          removed.push(...(node.matches("[data-message-id]") ? [node] : [...node.querySelectorAll<HTMLElement>("[data-message-id]")]));
        }
      }
      if (removed.length > 2) return;
      for (const row of removed) {
        const id = row.dataset.messageId ?? "";
        if (id && visible.has(id)) {
          remember(row);
          goneAway(id);
        }
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    api.command({
      id: "show-deleted",
      label: "Show deleted messages",
      description: "Opens the list of messages that disappeared from this channel.",
      run: () => {
        if (!gone.length) {
          api.notify("Nothing has been deleted in this channel since you opened it.");
          return;
        }
        panel?.remove();
        panel = undefined;
        render();
      }
    });

    resources.add(() => {
      mutations.disconnect();
      panel?.remove();
      panel = undefined;
      gone.length = 0;
    });
  }
} satisfies Plugin;
