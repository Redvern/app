import type { Plugin } from "../../api/types";
import { tooltip } from "../../components/tooltip";
import badge from "../../assets/redvern-developer.png";

const DEVELOPERS = new Set(["388114701084528640", "373554193870360576"]);
const BADGE = "fm-developer-badge";
const LABEL = "redvern developer";

function makeBadge(): HTMLElement {
  const mark = document.createElement("span");
  mark.className = BADGE;
  mark.dataset.fmRoot = "";
  mark.setAttribute("role", "img");
  mark.setAttribute("aria-label", LABEL);
  const image = new Image(18, 18);
  image.src = badge;
  image.alt = "";
  mark.append(image);
  return mark;
}

export default {
  id: "developer-badge",
  name: "Developer badge",
  description: "Shows the Redvern developer badge next to the Redvern developers' names.",
  version: "1.1.0",
  author: "redvern",
  tags: ["Chat"],
  enabledByDefault: true,
  start({ api, resources }) {
    resources.style(`
      .${BADGE} { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 4px; vertical-align: -4px; cursor: default; }
      .${BADGE} img { display: block; width: 18px; height: 18px; }
    `);
    const textOf = (node: HTMLElement): string => (node.textContent ?? "").trim();
    let lastCard: { id: string; at: number } | null = null;

    // The message header has one trigger on the avatar and one on the name.
    // Only the name trigger has text, so the avatar cannot add a second badge.
    api.observe("[data-user-card-trigger]", node => {
      const id = node.getAttribute("data-user-card-trigger") ?? "";
      if (!DEVELOPERS.has(id)) return;
      if (!textOf(node)) return;
      const parent = node.parentElement;
      if (parent?.querySelector(`:scope > .${BADGE}`)) return;
      const mark = makeBadge();
      const hide = tooltip(mark, LABEL);
      node.insertAdjacentElement("afterend", mark);
      return () => {
        hide();
        mark.remove();
      };
    });

    const cardBadge = (name: HTMLElement): void => {
      if (name.dataset.fmBadgeCard) return;
      let id = "";
      if (lastCard && Date.now() - lastCard.at < 2500) id = lastCard.id;
      if (!id) {
        const text = textOf(name);
        for (const trigger of document.querySelectorAll<HTMLElement>("[data-user-card-trigger]")) {
          const candidate = trigger.getAttribute("data-user-card-trigger") ?? "";
          if (candidate && DEVELOPERS.has(candidate) && textOf(trigger) === text) {
            id = candidate;
            break;
          }
        }
      }
      if (!id) return;
      name.dataset.fmBadgeCard = id;
      const row = name.nextElementSibling;
      const mark = makeBadge();
      tooltip(mark, LABEL);
      if (row instanceof HTMLElement && row.classList.contains("flex")) row.append(mark);
      else name.insertAdjacentElement("afterend", mark);
    };

    const scan = (root: ParentNode): void => {
      if (root instanceof HTMLElement && root.matches("p.text-xl.font-semibold")) cardBadge(root);
      for (const node of root.querySelectorAll<HTMLElement>("p.text-xl.font-semibold")) cardBadge(node);
    };

    const cards = new MutationObserver(records => {
      for (const record of records) {
        if (record.target instanceof HTMLElement && record.target.matches("p.text-xl.font-semibold")) {
          cardBadge(record.target);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement) scan(node);
        }
      }
    });
    cards.observe(document.body, { childList: true, subtree: true, characterData: true });
    scan(document);
    resources.add(() => cards.disconnect());

    const onClick = (event: Event): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest("[data-user-card-trigger]");
      if (!(trigger instanceof HTMLElement)) return;
      const id = trigger.getAttribute("data-user-card-trigger") ?? "";
      lastCard = DEVELOPERS.has(id) ? { id, at: Date.now() } : null;
    };
    document.addEventListener("pointerdown", onClick, true);
    resources.add(() => document.removeEventListener("pointerdown", onClick, true));
  }
} satisfies Plugin;
