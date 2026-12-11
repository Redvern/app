import { log } from "../utils/logger";
import { modalHost, openModal } from "./modal";
import { element } from "./primitives";

const menuLabel = "Copy User ID";
const itemLabel = "Switch account";
const listKey = "fm-accounts";
const requestKey = "fm-account-request";
const resultKey = "fm-account-result";
const beatKey = "fm-starter";
const staleHint = "Redvern is not running. Start Flackle from the shortcut.";

const shellClass = "fm-account-row flex items-center gap-1 rounded-lg bg-white/5 pr-1";
const mainClass = "flex flex-1 min-w-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 text-left cursor-pointer disabled:cursor-default";
const binClass = "fm-account-remove grid place-items-center w-7 h-7 shrink-0 rounded-md text-white/40 cursor-pointer";

interface SavedAccount {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  updatedAt?: string;
  current: boolean;
}

const label = (account: SavedAccount): string => account.displayName || account.username || account.id;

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

function beats(): boolean {
  try {
    const raw = localStorage.getItem(beatKey);
    const at = raw ? Number((JSON.parse(raw) as { at?: number })?.at) : 0;
    return Number.isFinite(at) && at > 0 && Date.now() - at < 20000;
  } catch {
    return false;
  }
}

function request(payload: { id: string } | { action: "add" } | { action: "remove"; id: string }): void {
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

function used(account: SavedAccount): string {
  const then = account.updatedAt ? Date.parse(account.updatedAt) : NaN;
  if (!Number.isFinite(then)) return "";
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.round(days / 30)}mo ago`;
}

function header(account: SavedAccount): HTMLElement {
  const node = element("div", "flex items-center gap-3 px-1 pb-3");
  node.append(avatar(account, "w-12 h-12"));
  const copy = element("div", "flex flex-col min-w-0");
  copy.append(element("b", "text-base font-semibold text-white truncate", label(account)));
  if (account.username) copy.append(element("span", "text-sm text-white/50", `@${account.username}`));
  node.append(copy);
  const badge = element("span", "ml-auto flex items-center gap-1.5 text-xs text-white/60");
  const dot = element("span", "w-2 h-2 rounded-full");
  dot.style.background = "var(--ui-status-online, #3ba55d)";
  badge.append(dot, document.createTextNode("Signed in"));
  node.append(badge);
  return node;
}

function row(account: SavedAccount, onPick: (account: SavedAccount) => void, onRemove: (account: SavedAccount) => void): HTMLElement {
  const node = element("div", shellClass);
  node.dataset.fmAccountRow = "";
  if (account.current) node.dataset.current = "";
  const main = element("button", mainClass);
  main.type = "button";
  main.append(avatar(account, "w-8 h-8"));
  const copy = element("span", "flex flex-col items-start min-w-0");
  copy.append(element("b", "text-sm font-medium text-white truncate max-w-[150px]", label(account)));
  if (account.username) copy.append(element("span", "text-xs font-normal text-white/50 truncate max-w-[150px]", `@${account.username}`));
  main.append(copy);
  if (account.current) {
    main.disabled = true;
    main.setAttribute("aria-current", "true");
    main.append(element("span", "ml-auto text-[11px] font-normal uppercase tracking-wide text-white/50", "Current"));
  } else {
    main.addEventListener("click", () => onPick(account));
  }
  node.append(main);
  if (!account.current) {
    const when = used(account);
    if (when) node.append(element("span", "shrink-0 text-[11px] text-white/35 tabular-nums", when));
    const bin = element("button", binClass);
    bin.type = "button";
    bin.title = `Remove ${label(account)}`;
    bin.setAttribute("aria-label", `Remove ${label(account)}`);
    bin.append(element("span", "text-base leading-none", "×"));
    bin.addEventListener("click", () => onRemove(account));
    node.append(bin);
  }
  return node;
}

function open(): void {
  const body = element("div", "flex flex-col gap-3");
  body.dataset.fmAccount = "";
  const list = element("div", "flex flex-col gap-2");
  const head = element("div");
  const note = element("p", "text-xs text-white/50");
  const error = element("p", "text-xs text-red-400");
  error.hidden = true;
  let timer = 0;
  let pending = 0;
  let confirmId = "";

  const stop = (): void => {
    window.clearTimeout(pending);
  };

  const pick = (account: SavedAccount): void => {
    stop();
    confirmId = "";
    request({ id: account.id });
    note.textContent = `Switching to ${label(account)}…`;
    error.hidden = true;
    for (const node of list.querySelectorAll("button")) node.disabled = true;
    pending = window.setTimeout(() => {
      error.hidden = false;
      error.textContent = "Flackle did not switch. Start Flackle from the shortcut, then try again.";
      note.textContent = "";
      render();
    }, 12000);
  };

  const remove = (account: SavedAccount): void => {
    stop();
    confirmId = "";
    request({ action: "remove", id: account.id });
    note.textContent = `Removing ${label(account)}…`;
    error.hidden = true;
    for (const node of list.querySelectorAll("button")) node.disabled = true;
    pending = window.setTimeout(() => {
      error.hidden = false;
      error.textContent = "Redvern did not remove the account. Start Flackle from the shortcut, then try again.";
      note.textContent = "";
      render();
    }, 10000);
  };

  const add = (): HTMLButtonElement => {
    const node = element("button", "fm-account-add");
    node.type = "button";
    node.append(element("span", "text-base leading-none", "+"), element("span", "", "Add account"));
    node.addEventListener("click", () => {
      stop();
      confirmId = "";
      request({ action: "add" });
      note.textContent = "Sign in with the account you want to add…";
      node.disabled = true;
      pending = window.setTimeout(() => {
        error.hidden = false;
        error.textContent = "Flackle did not open the login screen. Start Flackle from the shortcut, then try again.";
        note.textContent = "";
        node.disabled = false;
      }, 12000);
    });
    return node;
  };

  const confirm = (account: SavedAccount): HTMLElement => {
    const bar = element("div", "flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2");
    bar.append(element("span", "flex-1 min-w-0 truncate text-xs text-white/60", `Remove @${account.username || account.id}?`));
    const yes = element("button", "fm-account-confirm shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-white cursor-pointer");
    yes.type = "button";
    yes.textContent = "Remove";
    yes.addEventListener("click", () => remove(account));
    const no = element("button", "shrink-0 rounded-md px-2 py-1 text-xs text-white/60 hover:text-white cursor-pointer");
    no.type = "button";
    no.textContent = "Cancel";
    no.addEventListener("click", () => {
      confirmId = "";
      render();
    });
    bar.append(yes, no);
    return bar;
  };

  const render = (): void => {
    const raw = localStorage.getItem(resultKey);
    const result = raw ? raw.replace(/^"|"$/g, "") : "";
    if (result) {
      localStorage.removeItem(resultKey);
      stop();
      if (result === "missing" || result === "failed") {
        error.hidden = false;
        error.textContent = result === "missing" ? "That account is no longer saved. Add it again." : "Flackle could not switch accounts. Try again.";
      } else if (result === "removed") {
        note.textContent = "Account removed.";
      }
    }
    list.replaceChildren();
    const accounts = saved();
    const current = accounts.find(account => account.current);
    head.replaceChildren();
    head.hidden = !current;
    if (current) head.append(header(current), element("div", "h-px bg-white/10"));
    const others = accounts
      .filter(account => !account.current)
      .sort((a, b) => (Date.parse(b.updatedAt ?? "") || 0) - (Date.parse(a.updatedAt ?? "") || 0) || a.username.localeCompare(b.username));
    if (others.length) list.append(element("p", "px-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-white/40", "Switch to"));
    for (const account of others) list.append(row(account, pick, account => {
      confirmId = account.id;
      render();
    }));
    if (confirmId) {
      const target = accounts.find(account => account.id === confirmId);
      if (target) list.append(confirm(target));
      else confirmId = "";
    }
    if (!accounts.length) list.append(element("p", "text-xs text-white/50", "No accounts saved yet. Use Add account to sign in to one."));
    list.append(add());
    if (!beats() && accounts.length) {
      if (!note.textContent || note.textContent === staleHint) note.textContent = staleHint;
    } else if (note.textContent === staleHint) {
      note.textContent = "";
    }
  };

  const keys = (event: KeyboardEvent): void => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = [...list.querySelectorAll<HTMLElement>("[data-fm-account-row] button:not(:disabled), .fm-account-add:not(:disabled)")];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    if (index === -1) return;
    event.preventDefault();
    rows[index + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
  };

  body.addEventListener("keydown", keys);
  body.append(head, list, note, error);
  render();
  timer = window.setInterval(render, 1000);
  openModal(modalHost(), "Accounts", body, () => window.clearInterval(timer));
  (list.querySelector<HTMLElement>("[data-fm-account-row] button:not(:disabled)") ?? list.querySelector<HTMLElement>(".fm-account-add"))?.focus();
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
