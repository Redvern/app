import { DomObserver } from "../api/dom";
import { tooltip } from "../components/tooltip";
import badge from "../assets/redvern-developer.png";

const DEVELOPERS = new Set(["388114701084528640", "373554193870360576"]);
const BADGE = "fm-developer-badge";
const LABEL = "redvern developer";
const STYLE_ID = "fm-developer-badge-style";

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

let active: (() => void) | undefined;

// The badge belongs to Redvern itself. It is not a plugin, so every build
// shows it and there is no switch that can hide it.
export function startDeveloperBadge(): () => void {
  if (active) return active;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .${BADGE} { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 4px; vertical-align: -4px; cursor: default; }
    .${BADGE} img { display: block; width: 18px; height: 18px; }
  `;
  (document.head ?? document.documentElement).append(style);

  const textOf = (node: HTMLElement): string => (node.textContent ?? "").trim();
  const namesOf = (node: HTMLElement): string[] => {
    const names = new Set<string>();
    const add = (value: string): void => {
      const text = value.trim().replace(/^@+/, "");
      if (text) names.add(text);
    };
    for (const element of [node, ...node.querySelectorAll("span, p, button")]) add(element.textContent ?? "");
    return [...names];
  };
  const usernameOf = (node: HTMLElement): string => {
    const line = [...node.querySelectorAll<HTMLElement>("p, span")].find(element => textOf(element).startsWith("@"));
    const text = line ? textOf(line) : textOf(node).startsWith("@") ? textOf(node) : "";
    return text.replace(/^@+/, "").split(/\s+/)[0] ?? "";
  };
  let clicked: { id: string; names: string[]; username: string; at: number } | null = null;

  const isProfileCard = (card: HTMLElement): boolean => {
    if (card.querySelector('textarea[placeholder^="Message @"]')) return true;
    return [...card.querySelectorAll("button")].some(button => textOf(button) === "View Full Profile");
  };

  // The message header has one trigger on the avatar and one on the name.
  // Only the name trigger has text, so the avatar cannot add a second badge.
  // A member row is one trigger around the avatar and the two name lines,
  // so its badge goes inside the name line. Mentions start with "@" and
  // get no badge.
  const observers = new DomObserver();
  const stopTriggers = observers.observe("[data-user-card-trigger]", node => {
    const id = node.getAttribute("data-user-card-trigger") ?? "";
    if (!DEVELOPERS.has(id)) return;
    const text = textOf(node);
    if (!text || text.startsWith("@")) return;
    const username = [...node.querySelectorAll("p")].find(line => textOf(line).startsWith("@"));
    const nameLine = username?.previousElementSibling;
    const memberRow = !!username && nameLine instanceof HTMLElement;
    if (memberRow ? !!nameLine.querySelector(`.${BADGE}`) : !!node.parentElement?.querySelector(`:scope > .${BADGE}`)) return;
    const mark = makeBadge();
    const hide = tooltip(mark, LABEL);
    if (memberRow) nameLine.append(mark);
    else node.insertAdjacentElement("afterend", mark);
    return () => {
      hide();
      mark.remove();
    };
  });

  const idForName = (text: string, username: string): string => {
    if (clicked && Date.now() - clicked.at < 2500) {
      if (clicked.username && username) {
        if (clicked.username === username) return clicked.id;
      } else if (clicked.names.includes(text)) {
        return clicked.id;
      }
    }
    for (const trigger of document.querySelectorAll<HTMLElement>("[data-user-card-trigger]")) {
      const candidate = trigger.getAttribute("data-user-card-trigger") ?? "";
      if (!candidate || !DEVELOPERS.has(candidate)) continue;
      const known = usernameOf(trigger);
      const match = username ? known === username : namesOf(trigger).includes(text);
      if (match) return candidate;
    }
    return "";
  };

  const cardMarks = new WeakMap<HTMLElement, HTMLElement>();
  const cardKeys = new WeakMap<HTMLElement, string>();
  const madeMarks = new Set<HTMLElement>();
  const hides = new WeakMap<HTMLElement, () => void>();
  const removeMark = (mark: HTMLElement): void => {
    hides.get(mark)?.();
    hides.delete(mark);
    mark.remove();
  };
  const cardUsername = (name: HTMLElement): string => {
    const row = name.nextElementSibling;
    if (!(row instanceof HTMLElement)) return "";
    const line = [...row.querySelectorAll<HTMLElement>("p, span")].find(element => textOf(element).startsWith("@"));
    return line ? textOf(line).replace(/^@+/, "").split(/\s+/)[0] ?? "" : "";
  };
  const cardBadge = (name: HTMLElement): void => {
    const text = textOf(name);
    const username = cardUsername(name);
    const key = `${text}\u0000${username}`;
    const mark = cardMarks.get(name);
    if (mark) {
      if (cardKeys.get(name) === key) return;
      removeMark(mark);
      madeMarks.delete(mark);
      cardMarks.delete(name);
      cardKeys.delete(name);
    }
    if (!text) return;
    const card = name.closest<HTMLElement>('[class*="rounded-2xl"]');
    if (!card || !isProfileCard(card)) return;
    const id = idForName(text, username);
    if (!id) return;
    const row = name.nextElementSibling;
    const next = makeBadge();
    hides.set(next, tooltip(next, LABEL));
    if (row instanceof HTMLElement && row.classList.contains("flex")) row.append(next);
    else name.insertAdjacentElement("afterend", next);
    cardMarks.set(name, next);
    cardKeys.set(name, key);
    madeMarks.add(next);
  };

  const scan = (root: ParentNode): void => {
    if (root instanceof HTMLElement && root.matches("p.text-xl.font-semibold")) cardBadge(root);
    for (const node of root.querySelectorAll<HTMLElement>("p.text-xl.font-semibold")) cardBadge(node);
  };

  const cards = new MutationObserver(records => {
    for (const record of records) {
      const element = record.target instanceof Element ? record.target : record.target.parentElement;
      const card = element?.closest<HTMLElement>('[class*="rounded-2xl"]');
      const name = card?.querySelector<HTMLElement>("p.text-xl.font-semibold");
      if (name) cardBadge(name);
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement) scan(node);
      }
    }
  });
  cards.observe(document.body, { childList: true, subtree: true, characterData: true });
  scan(document);

  const remember = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger = target.closest("[data-user-card-trigger]");
    if (!(trigger instanceof HTMLElement)) return;
    const id = trigger.getAttribute("data-user-card-trigger") ?? "";
    clicked = DEVELOPERS.has(id) ? { id, names: namesOf(trigger), username: usernameOf(trigger), at: Date.now() } : null;
  };
  document.addEventListener("pointerdown", remember, true);
  document.addEventListener("click", remember, true);

  const stop = (): void => {
    stopTriggers();
    observers.dispose();
    cards.disconnect();
    document.removeEventListener("pointerdown", remember, true);
    document.removeEventListener("click", remember, true);
    for (const mark of madeMarks) removeMark(mark);
    madeMarks.clear();
    clicked = null;
    style.remove();
    if (active === stop) active = undefined;
  };
  active = stop;
  return stop;
}
