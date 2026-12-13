import type { Plugin } from "../../api/types";

export default {
  id: "clock", name: "Clock", description: "Shows the local time in the corner of the app.",
  version: "1.0.0", author: "redvern", tags: ["Utility"],
  enabledByDefault: false,
  start({ resources }) {
    const clock = document.createElement("time");
    clock.className = "jw-clock";
    clock.dataset.fmRoot = "";
    const tick = (): void => {
      const now = new Date();
      clock.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      clock.title = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
      clock.dateTime = now.toISOString();
    };
    tick();
    const timer = window.setInterval(tick, 15_000);
    resources.style(`
      .jw-clock { position: fixed; top: 11px; right: 152px; z-index: 2147481000; color: var(--ui-text-muted, #b0948f);
        font: 600 11px/1 "Inter Tight", sans-serif; letter-spacing: .04em; pointer-events: none; }
    `);
    document.body.append(clock);
    resources.add(() => {
      window.clearInterval(timer);
      clock.remove();
    });
  }
} satisfies Plugin;
