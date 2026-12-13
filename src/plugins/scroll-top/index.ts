import type { Plugin } from "../../api/types";

export default {
  id: "scroll-top", name: "Scroll to top", description: "Shows a button to jump back to the newest messages.",
  version: "1.0.0", author: "redvern", tags: ["Chat", "Utility"],
  enabledByDefault: false,
  start({ api, resources }) {
    let current: HTMLElement | null = null;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "jw-top-button";
    button.dataset.fmRoot = "";
    button.textContent = "Top";
    button.hidden = true;
    const update = (): void => {
      button.hidden = !(current && current.scrollTop > 600 && current.querySelector("[data-message-id]"));
    };
    button.addEventListener("click", () => current?.scrollTo({ top: 0, behavior: "smooth" }));
    api.observe(".simplebar-content-wrapper", scroller => {
      const onScroll = (): void => {
        if (!scroller.querySelector("[data-message-id]")) return;
        current = scroller;
        update();
      };
      scroller.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        scroller.removeEventListener("scroll", onScroll);
        if (current === scroller) {
          current = null;
          update();
        }
      };
    });
    resources.style(`
      .jw-top-button { position: fixed; right: 16px; bottom: 184px; z-index: 2147481000; padding: 8px 13px; border-radius: 999px;
        border: 1px solid var(--ui-chrome-border, rgba(255,255,255,.14)); background: var(--ui-layer-raised, #1d080b);
        color: var(--ui-text-secondary, #d6b8b2); font: 600 12px/1 "Inter Tight", sans-serif; cursor: pointer; }
      .jw-top-button:hover { color: #fff; border-color: var(--ui-text-accent, #ff4a44); }
      .jw-top-button[hidden] { display: none; }
    `);
    document.body.append(button);
    resources.add(() => button.remove());
  }
} satisfies Plugin;
