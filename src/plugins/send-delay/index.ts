import type { Plugin } from "../../api/types";

interface Pending {
  at: number;
  text: string;
}

export default {
  id: "send-delay",
  name: "Send delay",
  description: "Shows how long a message took to reach the chat, and warns when it is slow.",
  version: "1.0.0",
  author: "jewckle",
  tags: ["Chat", "Utility"],
  enabledByDefault: false,
  settings: {
    slow: { label: "Slow after (ms)", default: 1200 },
    keep: { label: "Keep the last time on screen", default: true }
  },
  start({ settings, resources, api }) {
    const slow = Math.max(200, Number(settings.slow) || 1200);
    let pending: Pending | undefined;
    let chip: HTMLElement | undefined;

    const show = (text: string, bad: boolean): void => {
      if (!chip) {
        chip = document.createElement("div");
        chip.dataset.jwSendDelay = "1";
        chip.style.cssText = "position:fixed;right:16px;bottom:84px;z-index:2147483000;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:600;color:#fff;background:#16a34a;box-shadow:0 2px 8px rgba(0,0,0,.45);pointer-events:none;";
        document.body.append(chip);
      }
      chip.textContent = text;
      chip.style.background = bad ? "#dc2626" : "#16a34a";
    };

    const composerText = (): string => {
      const box = document.querySelector<HTMLTextAreaElement>("textarea.rich-composer-input");
      return (box?.value ?? "").trim();
    };

    const begin = (): void => {
      const text = composerText();
      if (!text) return;
      pending = { at: performance.now(), text };
    };

    const settle = (row: HTMLElement): void => {
      if (!pending) return;
      const body = (row.textContent ?? "").replace(/\s+/g, " ");
      const head = pending.text.slice(0, 40);
      if (!body.includes(head)) return;
      const delay = Math.round(performance.now() - pending.at);
      pending = undefined;
      show(delay >= slow ? `sent in ${(delay / 1000).toFixed(2)} s` : `sent in ${delay} ms`, delay >= slow);
      if (delay >= slow) api.notify(`That message took ${(delay / 1000).toFixed(2)} s to show up. The chat may be slow right now.`);
      if (settings.keep !== true) window.setTimeout(() => chip?.remove(), 4000);
      else window.setTimeout(() => { chip?.remove(); chip = undefined; }, 15000);
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Enter" || event.shiftKey || event.ctrlKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (!target?.matches("textarea.rich-composer-input")) return;
      begin();
    };
    const onClick = (event: MouseEvent): void => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('button[aria-label="Send message"]')) begin();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerup", onClick, true);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          const row = node.matches("[data-message-id]") ? node : node.querySelector<HTMLElement>("[data-message-id]");
          if (row) settle(row);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    resources.add(() => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerup", onClick, true);
      observer.disconnect();
      chip?.remove();
      chip = undefined;
    });
  }
} satisfies Plugin;
