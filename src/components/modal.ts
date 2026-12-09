import { button, element } from "./primitives";
export const modalHost = (): Element => [...document.querySelectorAll('[role="dialog"]')].find(dialog => !dialog.closest("[data-fm-root]") && dialog.getBoundingClientRect().width > 0) ?? document.body;
export function openModal(host: Element, title: string, body: HTMLElement, closed: () => void = () => {}): () => void {
  const opener = document.activeElement as HTMLElement | null;
  const backdrop = element("div", "fm-modal-backdrop");
  backdrop.dataset.fmRoot = "";
  const modal = element("div", "fm-modal");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  const header = element("header", "fm-modal-header");
  const heading = element("h2", "", title);
  heading.id = `fm-modal-${Date.now()}`;
  modal.setAttribute("aria-labelledby", heading.id);
  const dismiss = button("", () => close(), "fm-icon-button", "close");
  dismiss.setAttribute("aria-label", "Close");
  dismiss.title = "Close";
  header.append(heading, dismiss);
  body.classList.add("fm-modal-body");
  modal.append(header, body);
  backdrop.append(modal);
  const escape = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && backdrop.isConnected) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  const shield = (event: Event): void => {
    if (!backdrop.contains(event.target as Node)) return;
    event.stopPropagation();
    if (event.type === "pointerdown" && event.target === backdrop) close();
  };
  let open = true;
  const close = (): void => {
    if (!open) return;
    open = false;
    window.removeEventListener("keydown", escape, true);
    backdrop.remove();
    closed();
    for (const type of ["pointerdown", "mousedown"]) window.removeEventListener(type, shield, true);
    if (opener?.isConnected) opener.focus();
  };
  window.addEventListener("keydown", escape, true);
  for (const type of ["pointerdown", "mousedown"]) window.addEventListener(type, shield, true);
  host.append(backdrop);
  (body.querySelector<HTMLElement>("input, button, textarea, select") ?? dismiss).focus();
  return close;
}
