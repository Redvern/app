import type { Plugin } from "../../api/types";
import { readRow, type MessageInfo } from "../helpers";

interface Gone extends MessageInfo {
  site: number;
  height: number;
  parent: HTMLElement;
  clone: HTMLElement;
  anchor: string;
  side: "before" | "after";
}

interface Frame {
  el: HTMLElement;
  index: number;
  base: number;
  id: string;
}

const frameOf = (node: HTMLElement): HTMLElement => {
  const frame = node.closest<HTMLElement>("[data-index]");
  return frame ?? node;
};

const offsetOf = (frame: HTMLElement): number => {
  const match = frame.style.transform.match(/translateY\((-?[\d.]+)px\)/);
  return match ? Number(match[1]) : frame.offsetTop;
};

const idOf = (frame: Element): string => frame.querySelector<HTMLElement>("[data-message-id]")?.dataset.messageId ?? "";

const placement = (parent: HTMLElement, id: string): { anchor: string; side: "before" | "after" } | null => {
  if (!/^\d+$/.test(id)) return null;
  const value = BigInt(id);
  let next = "";
  let previous = "";
  for (const row of parent.querySelectorAll<HTMLElement>("[data-message-id]:not([data-jw-ghost-row])")) {
    const other = row.dataset.messageId ?? "";
    if (!/^\d+$/.test(other)) continue;
    const number = BigInt(other);
    if (number > value && (!next || number < BigInt(next))) next = other;
    if (number < value && (!previous || number > BigInt(previous))) previous = other;
  }
  if (next) return { anchor: next, side: "before" };
  if (previous) return { anchor: previous, side: "after" };
  return null;
};

export default {
  id: "chat-sniper",
  name: "Chat sniper",
  description: "Keeps deleted messages in the chat, in red, so you can still read them.",
  version: "2.4.0",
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
    let requested = 0;

    for (const stale of document.querySelectorAll<HTMLElement>("[data-jw-ghost]")) stale.remove();
    for (const stale of document.querySelectorAll<HTMLElement>("[data-jw-base]")) {
      stale.style.transform = stale.dataset.jwBase ?? "";
      delete stale.dataset.jwBase;
    }

    resources.style(`
      [data-jw-ghost] { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important;
        pointer-events: none !important; background: rgba(248, 113, 113, .06) !important; }
      [data-jw-ghost] > div { border-left-color: #f87171 !important; }
      [data-jw-ghost] p, [data-jw-ghost] [class*="text-white"] { color: #f87171 !important; }
      [data-jw-ghost] [data-jw-ghost-tag] { margin-left: 6px; padding: 0 5px; border-radius: 4px; font-size: 10px; font-weight: 700;
        letter-spacing: .04em; text-transform: uppercase; color: #fca5a5; background: rgba(248, 113, 113, .16); }
    `);

    const remember = (row: HTMLElement): void => {
      if (row.hasAttribute("data-jw-ghost-row")) return;
      const info = readRow(row);
      if (!info.id || !info.text) return;
      known.set(info.id, info);
    };

    api.observe("[data-message-id]", row => {
      remember(row);
      return () => undefined;
    });
    for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) remember(row);

    const onScreen = (parent: HTMLElement, top: number, height: number): boolean => {
      const scroller = parent.closest<HTMLElement>(".simplebar-content-wrapper");
      if (!scroller) return true;
      const from = scroller.scrollTop;
      const to = scroller.scrollTop + scroller.clientHeight;
      return top + Math.max(height, 1) > from && top < to;
    };

    const layout = (): void => {
      for (const parent of new Set(ghosts.map(ghost => ghost.parent))) {
        const frames: Frame[] = [];
        const byId = new Map<string, Frame>();
        for (const child of parent.children) {
          if (!(child instanceof HTMLElement) || child.hasAttribute("data-jw-ghost") || !child.hasAttribute("data-index")) continue;
          const index = Number(child.getAttribute("data-index"));
          if (!Number.isFinite(index)) continue;
          const frame: Frame = { el: child, index, base: offsetOf(child), id: idOf(child) };
          frames.push(frame);
          if (frame.id) byId.set(frame.id, frame);
        }
        const visible = new Map<Gone, Frame>();
        for (const ghost of ghosts) {
          if (ghost.parent !== parent) continue;
          const anchor = byId.get(ghost.anchor);
          if (anchor) visible.set(ghost, anchor);
          ghost.clone.style.display = anchor ? "" : "none";
        }
        for (const frame of frames) {
          let shift = 0;
          for (const [ghost, anchor] of visible) {
            if (ghost.parent !== parent) continue;
            if (ghost.side === "before" ? frame.index >= anchor.index : frame.index > anchor.index) shift += ghost.height;
          }
          const value = shift > 0 ? `0px ${shift}px` : "";
          if (frame.el.style.translate !== value) frame.el.style.translate = value;
          if (shift > 0) frame.el.dataset.jwShift = "1";
          else delete frame.el.dataset.jwShift;
        }
        const groups = new Map<string, Gone[]>();
        for (const [ghost] of visible) {
          const key = `${ghost.anchor}:${ghost.side}`;
          const group = groups.get(key);
          if (group) group.push(ghost);
          else groups.set(key, [ghost]);
        }
        for (const group of groups.values()) {
          const first = group[0];
          if (!first) continue;
          const anchor = byId.get(first.anchor);
          if (!anchor) continue;
          const anchorTop = anchor.base + Number((anchor.el.style.translate.match(/(-?[\d.]+)px/) ?? [0, 0])[1]);
          group.sort((a, b) => a.site - b.site);
          if (first.side === "before") {
            let bottom = anchorTop;
            for (let index = group.length - 1; index >= 0; index -= 1) {
              const ghost = group[index];
              if (!ghost) continue;
              bottom -= ghost.height;
              ghost.clone.style.transform = `translateY(${bottom}px)`;
            }
          } else {
            let top = anchorTop + anchor.el.getBoundingClientRect().height;
            for (const ghost of group) {
              ghost.clone.style.transform = `translateY(${top}px)`;
              top += ghost.height;
            }
          }
        }
      }
    };

    const tick = (): void => {
      requested = 0;
      if (!ghosts.length) return;
      layout();
      requested = requestAnimationFrame(tick);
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

    const insert = (info: MessageInfo, frame: HTMLElement, parent: HTMLElement, anchor: string, side: "before" | "after", site: number): void => {
      if (ghosts.some(entry => entry.id === info.id && entry.clone.isConnected)) return;
      if (Date.now() < quietUntil) return;
      if (!parent.isConnected) return;
      const clone = frame.cloneNode(true) as HTMLElement;
      clone.dataset.jwGhost = "1";
      clone.removeAttribute("data-index");
      clone.style.zIndex = "1";
      const row = clone.querySelector<HTMLElement>("[data-message-id]");
      row?.setAttribute("data-jw-ghost-row", "1");
      for (const menu of clone.querySelectorAll<HTMLElement>("div[aria-hidden='true']")) {
        if (menu.querySelector("button")) menu.remove();
      }
      const tag = document.createElement("span");
      tag.setAttribute("data-jw-ghost-tag", "1");
      tag.textContent = "deleted";
      const buttons = clone.querySelectorAll<HTMLElement>("[data-user-card-trigger]");
      const line = buttons[buttons.length - 1]?.parentElement;
      const paragraph = clone.querySelector<HTMLElement>("[data-message-content] p");
      if (line) line.append(tag);
      else if (paragraph) paragraph.append(" ", tag);
      else clone.append(tag);
      parent.append(clone);
      const height = clone.getBoundingClientRect().height || 32;
      ghosts.push({ ...info, site, height, parent, clone, anchor, side });
      layout();
      while (ghosts.length > limit) {
        const oldest = ghosts[0];
        if (!oldest) break;
        drop(oldest);
      }
      if (requested === 0) requested = requestAnimationFrame(tick);
      if (settings.notices === true) api.notify(`${info.author || "Someone"}: ${info.text.slice(0, 80)}${info.text.length > 80 ? "…" : ""}`, "info", { duration: 8000 });
    };

    const mutations = new MutationObserver(records => {
      const removed: { node: HTMLElement; frame: HTMLElement; parent: HTMLElement; site: number; height: number; path: string }[] = [];
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (!(node instanceof HTMLElement) || node.closest("[data-jw-ghost]")) continue;
          const rows = node.matches("[data-message-id]") ? [node] : [...node.querySelectorAll<HTMLElement>("[data-message-id]")];
          for (const row of rows) {
            const frame = frameOf(row);
            const parent = frame.parentElement ?? (record.target instanceof HTMLElement ? record.target : null);
            if (!parent || !parent.isConnected) continue;
            removed.push({
              node: row,
              frame,
              parent,
              site: offsetOf(frame),
              height: frame.getBoundingClientRect().height || 32,
              path: location.pathname
            });
          }
        }
      }
      for (const entry of removed) {
        const info = readRow(entry.node);
        if (!/^\d+$/.test(info.id)) continue;
        if (!onScreen(entry.parent, entry.site, entry.height)) continue;
        remember(entry.node);
        const parent = entry.parent;
        window.setTimeout(() => {
          if (!parent.isConnected) return;
          if (location.pathname !== entry.path) return;
          if (document.querySelector(`[data-message-id="${CSS.escape(info.id)}"]:not([data-jw-ghost-row])`)) return;
          const spot = placement(parent, info.id);
          if (!spot) return;
          insert(info, entry.frame, parent, spot.anchor, spot.side, entry.site);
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
      if (requested) cancelAnimationFrame(requested);
      requested = 0;
      clearAll();
    });
  }
} satisfies Plugin;
