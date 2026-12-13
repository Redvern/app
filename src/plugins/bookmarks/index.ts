import type { Plugin } from "../../api/types";
import { readRow, writeStore } from "../helpers";
import { BOOKMARKS_KEY, BOOKMARK_JUMP_KEY, readBookmarks } from "../../components/bookmarkPage";

const channelLabel = (): string => {
  const active = document.querySelector<HTMLElement>('[class*="SidebarItem_item__"][data-sidebar-active="true"]')?.textContent;
  const header = document.querySelector<HTMLElement>('header h1, [class*="ChannelHeader"] h1')?.textContent;
  return active?.replace(/\s+/g, " ").trim() || header?.replace(/\s+/g, " ").trim() || location.pathname.split("/").filter(Boolean).pop() || "channel";
};

const clip = (text: string, limit = 150): string => text.length > limit ? `${text.slice(0, limit - 1)}…` : text;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export default {
  id: "bookmarks", name: "Bookmarks", description: "Saves messages on this device, then jumps back to them later.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api, resources }) {
    let items = readBookmarks();
    let open = false;

    const button = make("button", "jw-bm-button");
    button.type = "button";
    button.dataset.fmRoot = "";
    button.setAttribute("aria-expanded", "false");
    const panel = make("section", "jw-bm-panel");
    panel.dataset.fmRoot = "";
    panel.hidden = true;
    const head = make("div", "jw-bm-head");
    const title = make("strong", "jw-bm-title", "Bookmarks");
    const close = make("button", "jw-bm-close", "Close");
    close.type = "button";
    head.append(title, close);
    const list = make("div", "jw-bm-list");
    panel.append(head, list);
    document.body.append(button, panel);

    const flash = (id: string): boolean => {
      const row = document.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
      if (!row) return false;
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      row.dataset.jwBookmarkHit = "1";
      window.setTimeout(() => {
        delete row.dataset.jwBookmarkHit;
      }, 2400);
      return true;
    };

    function setOpen(next: boolean): void {
      open = next;
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    }

    const render = (): void => {
      button.textContent = items.length ? `Bookmarks ${items.length}` : "Bookmarks";
      list.replaceChildren();
      if (!items.length) {
        list.append(make("p", "jw-bm-empty", "No saved messages yet. Right-click a message and choose Save to bookmarks."));
        return;
      }
      for (const item of items) {
        const card = make("article", "jw-bm-item");
        const meta = make("div", "jw-bm-meta");
        meta.append(make("span", "jw-bm-where", item.where), make("span", "jw-bm-author", item.author || "unknown"));
        const text = make("p", "jw-bm-text", clip(item.text));
        const actions = make("div", "jw-bm-actions");
        const go = make("button", "jw-bm-go", "Go");
        go.type = "button";
        const remove = make("button", "jw-bm-remove", "Remove");
        remove.type = "button";
        go.addEventListener("click", () => {
          setOpen(false);
          if (location.pathname === item.path && flash(item.id)) return;
          try {
            sessionStorage.setItem(BOOKMARK_JUMP_KEY, item.id);
          } catch {
            // The jump still works when the message is on the current page.
          }
          location.assign(item.path);
        });
        remove.addEventListener("click", () => {
          items = items.filter(entry => entry.id !== item.id);
          writeStore(BOOKMARKS_KEY, items);
          render();
        });
        actions.append(go, remove);
        card.append(meta, text, actions);
        list.append(card);
      }
    };

    button.addEventListener("click", () => {
      setOpen(!open);
    });
    close.addEventListener("click", () => {
      setOpen(false);
    });
    const syncBookmarks = (): void => {
      items = readBookmarks();
      render();
    };
    window.addEventListener("jw-bookmarks-change", syncBookmarks);
    const escape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", escape);

    api.contextMenu({
      id: "save-bookmark",
      label: "Save to bookmarks",
      selector: "[data-message-id]",
      matches: row => (row.dataset.messageId ?? "").length > 0,
      run(row) {
        const info = readRow(row);
        if (!info.id) return;
        if (items.some(item => item.id === info.id)) {
          api.notify("This message is already in your bookmarks.");
          return;
        }
        items.unshift({ id: info.id, author: info.author, text: info.text, path: location.pathname, where: channelLabel(), at: Date.now() });
        items = items.slice(0, 200);
        writeStore(BOOKMARKS_KEY, items);
        render();
        api.notify("Saved to bookmarks.");
      }
    });

    resources.style(`
      .jw-bm-button { position: fixed; right: 16px; bottom: 140px; z-index: 2147481000; padding: 8px 13px; border-radius: 999px;
        border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14)); background: var(--ui-layer-raised, #1d080b);
        color: var(--ui-text-secondary, #d6b8b2); font: 600 12px/1 "Inter Tight", sans-serif; cursor: pointer; }
      .jw-bm-button:hover { color: #fff; border-color: var(--ui-text-accent, #ff4a44); }
      .jw-bm-panel { position: fixed; right: 16px; bottom: 186px; z-index: 2147481000; width: min(350px, calc(100vw - 32px));
        max-height: min(52vh, 430px); overflow: auto; padding: 12px; border-radius: 14px;
        border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14)); background: var(--ui-layer-raised, #1d080b);
        color: var(--ui-text-primary, #faf0ea); box-shadow: 0 18px 50px rgba(0,0,0,.45); font: 13px/1.45 "Inter Tight", sans-serif; }
      .jw-bm-panel[hidden], .jw-bm-empty[hidden] { display: none; }
      .jw-bm-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
      .jw-bm-title { font-size: 14px; font-weight: 700; }
      .jw-bm-close { padding: 0; border: 0; background: none; color: var(--ui-text-muted, #b0948f); font: inherit; cursor: pointer; }
      .jw-bm-close:hover { color: #fff; }
      .jw-bm-empty { margin: 4px 2px; color: var(--ui-text-muted, #b0948f); }
      .jw-bm-item { padding: 9px 0; border-top: 1px solid var(--ui-chrome-border, rgba(255,255,255,.1)); }
      .jw-bm-item:first-child { border-top: 0; }
      .jw-bm-meta { display: flex; align-items: baseline; gap: 8px; font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; }
      .jw-bm-where { color: var(--ui-text-accent, #ff4a44); font-weight: 700; }
      .jw-bm-author { color: var(--ui-text-muted, #b0948f); }
      .jw-bm-text { margin: 4px 0 6px; color: var(--ui-text-secondary, #d6b8b2); overflow-wrap: anywhere; }
      .jw-bm-actions { display: flex; gap: 8px; }
      .jw-bm-go, .jw-bm-remove { padding: 4px 9px; border-radius: 7px; border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14));
        background: var(--ui-layer-nested, #23090d); color: var(--ui-text-primary, #faf0ea); font: 600 11px/1.4 "Inter Tight", sans-serif; cursor: pointer; }
      .jw-bm-go:hover, .jw-bm-remove:hover { border-color: var(--ui-text-accent, #ff4a44); color: #fff; }
      [data-jw-bookmark-hit] { outline: 2px solid var(--ui-text-accent, #ff4a44) !important; outline-offset: -2px; }
    `);
    render();
    try {
      const jump = sessionStorage.getItem(BOOKMARK_JUMP_KEY);
      if (jump) {
        sessionStorage.removeItem(BOOKMARK_JUMP_KEY);
        let tries = 0;
        const timer = window.setInterval(() => {
          tries += 1;
          if (flash(jump) || tries > 32) window.clearInterval(timer);
        }, 250);
        resources.add(() => window.clearInterval(timer));
      }
    } catch {
      // A blocked session storage only removes the cross-page jump.
    }
    resources.add(() => {
      document.removeEventListener("keydown", escape);
      window.removeEventListener("jw-bookmarks-change", syncBookmarks);
      button.remove();
      panel.remove();
    });
  }
} satisfies Plugin;
