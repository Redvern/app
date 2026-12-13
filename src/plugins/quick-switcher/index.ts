import type { Plugin } from "../../api/types";

interface Entry {
  label: string;
  href: string;
  link: HTMLAnchorElement;
}

const collect = (): Entry[] => {
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/app/"]')) {
    if (!link.isConnected || !link.getClientRects().length) continue;
    const href = link.getAttribute("href") ?? "";
    if (!/^\/app\/(channels|dm)\//.test(href) || seen.has(href)) continue;
    const label = (link.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!label) continue;
    seen.add(href);
    entries.push({ label, href, link });
  }
  return entries.sort((a, b) => a.label.localeCompare(b.label)).slice(0, 200);
};

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export default {
  id: "quick-switcher", name: "Quick switcher", description: "Press Ctrl+K to jump to any channel or direct message.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api, resources }) {
    let entries: Entry[] = [];
    let shown: Entry[] = [];
    let index = 0;

    const overlay = make("div", "jw-qs-overlay");
    overlay.dataset.fmRoot = "";
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Quick switcher");
    const box = make("div", "jw-qs-box");
    const input = document.createElement("input");
    input.type = "search";
    input.className = "jw-qs-input";
    input.placeholder = "Jump to a channel or direct message…";
    input.setAttribute("aria-label", "Search channels");
    const list = make("div", "jw-qs-list");
    list.setAttribute("role", "listbox");
    box.append(input, list);
    overlay.append(box);
    document.body.append(overlay);

    const close = (): void => {
      overlay.hidden = true;
      input.value = "";
    };

    const run = (entry: Entry): void => {
      close();
      entry.link.click();
    };

    const paint = (): void => {
      list.replaceChildren();
      if (!shown.length) {
        list.append(make("p", "jw-qs-empty", entries.length ? "No match." : "No channels found. Open a server first."));
        return;
      }
      shown.forEach((entry, position) => {
        const button = make("button", "jw-qs-item");
        button.type = "button";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(position === index));
        if (position === index) button.classList.add("is-active");
        button.append(make("span", "jw-qs-label", entry.label), make("span", "jw-qs-path", entry.href));
        button.addEventListener("pointerenter", () => {
          index = position;
          paint();
        });
        button.addEventListener("click", () => run(entry));
        list.append(button);
      });
    };

    const filter = (): void => {
      const query = input.value.trim().toLowerCase();
      shown = entries.filter(entry => !query || entry.label.toLowerCase().includes(query) || entry.href.toLowerCase().includes(query)).slice(0, 40);
      index = Math.min(index, Math.max(0, shown.length - 1));
      paint();
    };

    const open = (): void => {
      if (!overlay.hidden) return;
      entries = collect();
      shown = entries.slice(0, 40);
      index = 0;
      input.value = "";
      overlay.hidden = false;
      paint();
      window.setTimeout(() => input.focus(), 0);
    };

    input.addEventListener("input", () => {
      index = 0;
      filter();
    });
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!shown.length) return;
        index = (index + (event.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length;
        paint();
      } else if (event.key === "Enter") {
        const entry = shown[index];
        if (entry) run(entry);
      } else if (event.key === "Escape") {
        close();
      }
    });
    overlay.addEventListener("pointerdown", event => {
      if (event.target === overlay) close();
    });
    const hotkey = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        event.stopPropagation();
        open();
      }
    };
    document.addEventListener("keydown", hotkey, true);
    api.command({
      id: "open-quick-switcher",
      label: "Quick switcher",
      description: "Jump to a channel or direct message.",
      run: open
    });

    resources.style(`
      .jw-qs-overlay { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: flex-start; justify-content: center;
        padding: 12vh 16px 16px; background: rgba(0,0,0,.55); backdrop-filter: blur(3px); }
      .jw-qs-overlay[hidden] { display: none; }
      .jw-qs-box { width: min(520px, 100%); overflow: hidden; border-radius: 14px; border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14));
        background: var(--ui-layer-raised, #1d080b); box-shadow: 0 24px 70px rgba(0,0,0,.55); font: 14px/1.4 "Inter Tight", sans-serif; }
      .jw-qs-input { width: 100%; padding: 14px 16px; border: 0; border-bottom: 1px solid var(--ui-chrome-border, rgba(255,255,255,.12));
        background: var(--ui-layer-nested, #23090d); color: var(--ui-text-primary, #faf0ea); font: inherit; outline: none; }
      .jw-qs-input::placeholder { color: var(--ui-text-muted, #b0948f); }
      .jw-qs-list { max-height: 45vh; overflow: auto; padding: 6px; }
      .jw-qs-item { display: flex; width: 100%; align-items: baseline; justify-content: space-between; gap: 14px; padding: 9px 10px;
        border: 0; border-radius: 8px; background: transparent; color: var(--ui-text-primary, #faf0ea); font: inherit; text-align: left; cursor: pointer; }
      .jw-qs-item.is-active, .jw-qs-item:hover { background: color-mix(in srgb, var(--ui-text-accent, #ff4a44) 20%, transparent); }
      .jw-qs-label { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .jw-qs-path { flex: none; max-width: 46%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--ui-text-muted, #b0948f); font-size: 11px; }
      .jw-qs-empty { padding: 14px 12px; color: var(--ui-text-muted, #b0948f); }
    `);
    resources.add(() => {
      document.removeEventListener("keydown", hotkey, true);
      overlay.remove();
    });
  }
} satisfies Plugin;
