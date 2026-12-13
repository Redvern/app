import { button, element, heading } from "./primitives";

export interface SavedBookmark {
  id: string;
  author: string;
  text: string;
  path: string;
  where: string;
  at: number;
}

export const BOOKMARKS_KEY = "jw.bookmarks";
export const BOOKMARK_JUMP_KEY = "jw.bookmark-jump";

export function readBookmarks(): SavedBookmark[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is SavedBookmark => Boolean(item && typeof item.id === "string" && typeof item.text === "string" && typeof item.path === "string"));
  } catch {
    return [];
  }
}

export function bookmarksPage(): HTMLElement {
  const root = element("div", "fm-page");
  const bookmarks = readBookmarks();
  root.append(heading("Bookmarks", `${bookmarks.length} saved message${bookmarks.length === 1 ? "" : "s"} on this device.`));
  if (!bookmarks.length) {
    root.append(element("div", "fm-empty", "No bookmarked messages yet. Right-click a message and choose Save to bookmarks."));
    return root;
  }

  const list = element("div", "fm-plugin-list");
  for (const item of bookmarks) {
    const card = element("section", "fm-plugin-card fm-bookmark-card");
    const title = element("h3", "", `${item.where || "Conversation"} · ${item.author || "Unknown author"}`);
    const text = element("p", "fm-plugin-description", item.text);
    text.style.whiteSpace = "pre-wrap";
    text.style.overflowWrap = "anywhere";
    const actions = element("div", "fm-actions");
    actions.append(button("Go to message", () => {
      try {
        sessionStorage.setItem(BOOKMARK_JUMP_KEY, item.id);
      } catch {
        // Current-chat navigation still works without session storage.
      }
      if (location.pathname !== item.path) location.assign(item.path);
      else {
        const row = document.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(item.id)}"]`);
        row?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (row) {
          row.dataset.jwBookmarkHit = "1";
          window.setTimeout(() => delete row.dataset.jwBookmarkHit, 2400);
        }
      }
    }, "fm-ghost"));
    actions.append(button("Remove", () => {
      const next = readBookmarks().filter(bookmark => bookmark.id !== item.id);
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("jw-bookmarks-change"));
      } catch {
        // Keep the current view usable when browser storage is unavailable.
      }
      const updated = bookmarksPage();
      root.replaceWith(updated);
    }, "fm-ghost"));
    card.append(title, text, actions);
    list.append(card);
  }
  root.append(list);
  return root;
}
