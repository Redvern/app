import type { Plugin } from "../../api/types";
import { readRow } from "../helpers";

export default {
  id: "keyword-highlight",
  name: "Keyword highlight",
  description: "Puts a coloured bar on messages that use your words.",
  version: "1.0.0",
  author: "redvern",
  tags: ["Chat"],
  enabledByDefault: false,
  settings: {
    words: { label: "Words, separated by commas", default: "urgent, meeting" },
    colour: { label: "Bar colour", default: "#f59e0b" },
    case: { label: "Match case", default: false }
  },
  start({ settings, resources, api }) {
    const words = String(settings.words ?? "")
      .split(",")
      .map(word => word.trim())
      .filter(Boolean);
    if (!words.length) {
      api.notify("Keyword highlight is on, but there are no words yet. Add some in plugin settings.");
      return;
    }
    const sensitive = settings.case === true;
    const colour = String(settings.colour || "#f59e0b");
    const pattern = new RegExp(`(${words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, sensitive ? "" : "i");

    const mark = (row: HTMLElement): void => {
      const hit = pattern.test(readRow(row).text);
      if (hit) {
        row.dataset.jwKeyword = "1";
        row.style.setProperty("--jw-kw", colour);
      } else {
        delete row.dataset.jwKeyword;
        row.style.removeProperty("--jw-kw");
      }
    };
    resources.style(`
      [data-message-id][data-jw-keyword] { border-left-color: var(--jw-kw, #f59e0b) !important; background: color-mix(in srgb, var(--jw-kw, #f59e0b) 8%, transparent) !important; }
      [data-message-id][data-jw-keyword] p { color: var(--jw-kw, #f59e0b) !important; }
    `);
    const all = (): void => {
      for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) mark(row);
    };
    api.observe("[data-message-id]", row => {
      mark(row);
      return () => {
        delete row.dataset.jwKeyword;
        row.style.removeProperty("--jw-kw");
      };
    });
    all();
    let timer = 0;
    const watcher = new MutationObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(all, 250);
    });
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    resources.add(() => {
      clearTimeout(timer);
      watcher.disconnect();
      for (const row of document.querySelectorAll<HTMLElement>("[data-message-id]")) {
        delete row.dataset.jwKeyword;
        row.style.removeProperty("--jw-kw");
      }
    });
  }
} satisfies Plugin;
