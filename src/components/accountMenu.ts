import { log } from "../utils/logger";
import { modalHost, openModal } from "./modal";
import { element } from "./primitives";

const menuLabel = "Copy User ID";
const itemLabel = "Switch account";
const listKey = "fm-accounts";
const requestKey = "fm-account-request";
const resultKey = "fm-account-result";

const rowClass = "fm-account-row w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-white/80 bg-white/5 hover:bg-white/10 hover:text-white transition-colors cursor-pointer disabled:opacity-70 disabled:cursor-default disabled:hover:bg-white/5 disabled:hover:text-white/80";

interface SavedAccount {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  current: boolean;
}

function saved(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(listKey);
    const value: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is SavedAccount => Boolean(entry) && typeof entry === "object" && typeof (entry as SavedAccount).id === "string");
  } catch {
    return [];
  }
}

function request(payload: { id: string } | { action: "add" }): void {
  localStorage.setItem(requestKey, JSON.stringify(payload));
}

function avatar(account: SavedAccount, size: string): HTMLElement {
  if (account.avatar) {
    const image = element("img", `${size} rounded-full object-cover shrink-0`);
    image.src = account.avatar;
    image.alt = "";
    image.loading = "lazy";
    return image;
  }
  return element("span", `${size} rounded-full shrink-0 bg-white/10`);
}

function header(account: SavedAccount): HTMLElement {
  const node = element("div", "flex items-center gap-3 px-1 pb-3");
  node.append(avatar(account, "w-12 h-12"));
  const copy = element("div", "flex flex-col min-w-0");
  copy.append(element("b", "text-base font-semibold text-white truncate", account.displayName || account.username || account.id));
  if (account.username) copy.append(element("span", "text-sm text-white/50", `@${account.username}`));
  node.append(copy);
  const badge = element("span", "ml-auto flex items-center gap-1.5 text-xs text-white/60");
  const dot = element("span", "w-2 h-2 rounded-full");
  dot.style.background = "var(--ui-status-online, #3ba55d)";
  badge.append(dot, document.createTextNode("Signed in"));
  node.append(badge);
  return node;
}

function row(account: SavedAccount, onPick: (account: SavedAccount) => void): HTMLButtonElement {
  const node = element("button", rowClass);
  node.type = "button";
  if (account.avatar) {
    const image = element("img", "w-8 h-8 rounded-full object-cover shrink-0");
    image.src = account.avatar;
    image.alt = "";
    image.loading = "lazy";
    node.append(image);
  } else node.append(element("span", "w-8 h-8 rounded-full shrink-0 bg-white/10"));
  const copy = element("span", "flex flex-col items-start min-w-0");
  copy.append(element("b", "text-sm font-medium text-white truncate max-w-[220px]", account.displayName || account.username || account.id));
  if (account.username) copy.append(element("span", "text-xs font-normal text-white/50", `@${account.username}`));
  node.append(copy);
  if (account.current) {
    node.disabled = true;
    node.append(element("span", "ml-auto text-[11px] font-normal uppercase tracking-wide text-white/50", "Current"));
  } else {
    node.addEventListener("click", () => onPick(account));
  }
  return node;
}

function open(): void {
  const body = element("div", "flex flex-col gap-3");
  body.dataset.fmAccount = "";
  const list = element("div", "flex flex-col gap-2");
  const head = element("div");
  const note = element("p", "text-xs text-white/50", "Your session stays saved on this PC. Flackle reloads when you switch.");
  const error = element("p", "text-xs text-red-400");
  error.hidden = true;
  let timer = 0;
  let pending = 0;

  const pick = (account: SavedAccount): void => {
    request({ id: account.id });
    note.textContent = `Switching to ${account.displayName || account.username || account.id}…`;
    error.hidden = true;
    for (const node of list.querySelectorAll("button")) node.disabled = true;
    window.clearTimeout(pending);
    pending = window.setTimeout(() => {
      error.hidden = false;
      error.textContent = "Flackle did not switch. Start Flackle from the shortcut, then try again.";
      note.textContent = "";
      render();
    }, 12000);
  };

  const add = (): HTMLButtonElement => {
    const node = element("button", "fm-account-add");
    node.type = "button";
    node.append(element("span", "text-base leading-none", "+"), element("span", "", "Add account"));
    node.addEventListener("click", () => {
      request({ action: "add" });
      note.textContent = "Sign in with the account you want to add…";
      node.disabled = true;
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        error.hidden = false;
        error.textContent = "Flackle did not open the login screen. Start Flackle from the shortcut, then try again.";
        note.textContent = "";
        node.disabled = false;
      }, 12000);
    });
    return node;
  };

  const render = (): void => {
    const result = localStorage.getItem(resultKey);
    if (result) {
      localStorage.removeItem(resultKey);
      if (result === "missing" || result === "failed") {
        error.hidden = false;
        error.textContent = result === "missing" ? "That account is no longer saved. Add it again." : "Flackle could not switch accounts. Try again.";
      }
    }
    list.replaceChildren();
    const accounts = saved();
    const current = accounts.find(account => account.current);
    head.replaceChildren();
    head.hidden = !current;
    if (current) head.append(header(current), element("div", "h-px bg-white/10"));
    const others = accounts.filter(account => !account.current);
    if (others.length) list.append(element("p", "px-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-white/40", "Switch to"));
    for (const account of others) list.append(row(account, pick));
    if (!accounts.length) list.append(element("p", "text-xs text-white/50", "No accounts saved yet. Use Add account to sign in to one."));
    list.append(add());
  };

  body.append(head, list, note, error);
  render();
  timer = window.setInterval(render, 1000);
  openModal(modalHost(), "Accounts", body, () => window.clearInterval(timer));
}

function item(anchor: HTMLButtonElement): HTMLButtonElement {
  const copy = anchor.cloneNode(true) as HTMLButtonElement;
  const text = [...copy.childNodes].reverse().find(node => node.nodeType === Node.TEXT_NODE);
  if (text) text.textContent = itemLabel;
  else copy.append(itemLabel);
  copy.dataset.fmAccountSwitch = "";
  copy.removeAttribute("aria-label");
  copy.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    open();
  });
  return copy;
}

export function startAccountMenu(): () => void {
  const patch = (): void => {
    for (const anchor of document.querySelectorAll<HTMLButtonElement>("button")) {
      if (anchor.textContent?.trim() !== menuLabel) continue;
      const parent = anchor.parentElement;
      if (!parent || parent.querySelector("[data-fm-account-switch]")) continue;
      try {
        anchor.after(item(anchor));
      } catch (error) {
        log("core", "Could not add the switch account item", error);
      }
    }
  };
  const observer = new MutationObserver(patch);
  observer.observe(document.body, { childList: true, subtree: true });
  patch();
  return () => {
    observer.disconnect();
    for (const node of document.querySelectorAll("[data-fm-account-switch]")) node.remove();
  };
}
