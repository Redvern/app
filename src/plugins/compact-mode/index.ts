import type { Plugin } from "../../api/types";

export default {
  id: "compact-mode",
  name: "Compact mode",
  description: "Tighter messages. Hides avatars so more fit on the screen.",
  version: "1.0.0",
  author: "jewckle",
  tags: ["Chat", "Look"],
  enabledByDefault: false,
  settings: {
    avatars: { label: "Hide avatars", default: true },
    spacing: { label: "Tight spacing", default: true },
    previews: { label: "Hide reply previews", default: false }
  },
  start({ settings, resources }) {
    const rules: string[] = [];
    if (settings.avatars === true) {
      rules.push("[data-message-id] [data-user-card-trigger] { display: none !important; }");
      rules.push("[data-message-id] .flex.items-start.gap-3 { gap: 0 !important; padding-left: 4px !important; }");
    }
    if (settings.spacing === true) {
      rules.push("[data-message-id] { padding-top: 1px !important; padding-bottom: 1px !important; margin-top: 0 !important; }");
      rules.push("[data-message-id] p { line-height: 1.3 !important; }");
      rules.push("[class*='message-list-scroll'] .pr-4.pt-4.pb-4 { padding-top: 6px !important; }");
    }
    if (settings.previews === true) rules.push("[data-message-id] button.group\\/reply { display: none !important; }");
    if (!rules.length) return;
    return resources.style(rules.join("\n"));
  }
} satisfies Plugin;
