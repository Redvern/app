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
  version: "1.1.1",
  author: "redvern",
  tags: ["Chat"],
  enabledByDefault: true,
  start({ api, resources }) {
    resources.style(`
      .${BADGE} { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 4px; vertical-align: -4px; cursor: default; }
      .${BADGE} img { display: block; width: 18px; height: 18px; }
    `);
    const textOf = (node: HTMLElement): string => (node.textContent ?? "").trim();
    let clicked: { id: string; name: string; at: number } | null = null;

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

    const idForName = (text: string): string => {
      if (clicked && Date.now() - clicked.at < 2500 && clicked.name === text) return clicked.id;
      for (const trigger of document.querySelectorAll<HTMLElement>("[data-user-card-trigger]")) {
        const candidate = trigger.getAttribute("data-user-card-trigger") ?? "";
        if (candidate && DEVELOPERS.has(candidate) && textOf(trigger) === text) return candidate;
      }
      return "";
    };

    const cardMarks = new WeakMap<HTMLElement, HTMLElement>();
    const cardText = new WeakMap<HTMLElement, string>();
    const cardBadge = (name: HTMLElement): void => {
      const text = textOf(name);
      const mark = cardMarks.get(name);
      if (mark) {
        if (cardText.get(name) === text) return;
        mark.remove();
        cardMarks.delete(name);
        cardText.delete(name);
      }
      if (!text) return;
      const id = idForName(text);
      if (!id) return;
      const row = name.nextElementSibling;
      const next = makeBadge();
      tooltip(next, LABEL);
      if (row instanceof HTMLElement && row.classList.contains("flex")) row.append(next);
      else name.insertAdjacentElement("afterend", next);
      cardMarks.set(name, next);
      cardText.set(name, text);
    };

    const scan = (root: ParentNode): void => {
      if (root instanceof HTMLElement && root.matches("p.text-xl.font-semibold")) cardBadge(root);
      for (const node of root.querySelectorAll<HTMLElement>("p.text-xl.font-semibold")) cardBadge(node);
    };

    const cards = new MutationObserver(records => {
      for (const record of records) {
        const target = record.target;
        if (record.type === "characterData" && target.parentElement instanceof HTMLElement && target.parentElement.matches("p.text-xl.font-semibold")) {
          cardBadge(target.parentElement);
          continue;
        }
        if (target instanceof HTMLElement && target.matches("p.text-xl.font-semibold")) {
          cardBadge(target);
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

    const remember = (event: Event): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest("[data-user-card-trigger]");
      if (!(trigger instanceof HTMLElement)) return;
      const id = trigger.getAttribute("data-user-card-trigger") ?? "";
      clicked = DEVELOPERS.has(id) ? { id, name: textOf(trigger), at: Date.now() } : null;
    };
    document.addEventListener("pointerdown", remember, true);
    document.addEventListener("click", remember, true);
    resources.add(() => {
      document.removeEventListener("pointerdown", remember, true);
      document.removeEventListener("click", remember, true);
    });
  }
} satisfies Plugin;
