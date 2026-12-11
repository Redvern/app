import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import plugin from "../src/plugins/developer-badge/index";

const BADGE = ".fm-developer-badge";
const DEV = "373554193870360576";
const OTHER_DEV = "388114701084528640";

let window: Window;

function render(html: string): void {
  window = new Window({ url: "https://flackle.com/app" });
  Object.assign(globalThis, {
    window,
    document: window.document,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
    Image: window.Image,
    MutationObserver: window.MutationObserver
  });
  window.document.body.innerHTML = html;
  const all = (selector: string): HTMLElement[] =>
    Array.from(window.document.querySelectorAll(selector)) as unknown as HTMLElement[];
  const observe = (selector: string, apply: (node: HTMLElement) => void | (() => void)) => {
    const observer = new window.MutationObserver(() => {
      for (const node of all(selector)) apply(node);
    });
    observer.observe(window.document.body, { childList: true, subtree: true });
    for (const node of all(selector)) apply(node);
    return () => observer.disconnect();
  };
  const api = { observe };
  const resources = { style: () => {}, add: () => {} };
  plugin.start({ api, resources } as never);
}

const settle = () => new Promise(resolve => setTimeout(resolve, 30));

async function waitFor(check: () => boolean): Promise<void> {
  const deadline = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("expected the badge to appear in time");
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

function card(id: string, name: string, username: string): string {
  return `
    <div id="${id}" class="rounded-2xl">
      <p class="text-xl font-semibold">${name}</p>
      <div class="flex items-center gap-2"><p>@${username}</p></div>
      <textarea placeholder="Message @${username}"></textarea>
    </div>
  `;
}

function click(selector: string): void {
  window.document.querySelector(selector)!.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
}

test("badges the developer name and member row, but not avatars or mentions", async () => {
  render(`
    <header id="header">
      <img data-user-card-trigger="${DEV}" alt="">
      <span data-user-card-trigger="${DEV}">gng</span>
      <img data-user-card-trigger="999" alt="">
      <span data-user-card-trigger="999">Other</span>
    </header>
    <div id="member" data-user-card-trigger="${OTHER_DEV}">
      <img alt="">
      <div class="min-w-0">
        <p class="font-semibold">gng</p>
        <p class="text-xs">@gng</p>
      </div>
    </div>
    <p id="mention"><span data-user-card-trigger="${DEV}">@gng</span> hello</p>
  `);
  await settle();

  assert.equal(window.document.querySelector("#header")!.querySelectorAll(BADGE).length, 1);
  const name = (Array.from(window.document.querySelectorAll(`#header [data-user-card-trigger="${DEV}"]`)) as unknown as HTMLElement[]).find(node => node.tagName === "SPAN")!;
  assert.ok(name.nextElementSibling?.classList.contains("fm-developer-badge"));

  const member = window.document.querySelector("#member")!;
  assert.equal(member.querySelectorAll(BADGE).length, 1);
  assert.ok(member.querySelector("p.font-semibold")!.querySelector(BADGE));

  assert.equal(window.document.querySelector("#mention")!.querySelectorAll(BADGE).length, 0);
});

test("leaves role popups alone and finds the account behind a profile card", async () => {
  render(`
    <div id="member" data-user-card-trigger="${DEV}">
      <div><p class="font-semibold">gng</p><p>@gng</p></div>
    </div>
    <div id="popup" class="rounded-2xl">
      <div role="dialog">
        <p class="text-xl font-semibold">gng</p>
        <p>@gng</p>
      </div>
    </div>
    ${card("card", "gng", "gng")}
  `);
  await settle();

  assert.equal(window.document.querySelector("#popup")!.querySelectorAll(BADGE).length, 0);
  assert.equal(window.document.querySelector("#card")!.querySelectorAll(BADGE).length, 1);
  assert.ok(window.document.querySelector("#card")!.querySelector(".flex.items-center.gap-2")!.querySelector(BADGE));
});

test("badges a profile card opened from a message with no member row", async () => {
  render(`
    <header>
      <img data-user-card-trigger="${DEV}" alt="">
      <span id="dev-name" data-user-card-trigger="${DEV}">gng</span>
    </header>
  `);
  await settle();

  click("#dev-name");
  window.document.body.insertAdjacentHTML("beforeend", card("card", "gng", "gng"));
  await waitFor(() => !!window.document.querySelector("#card")!.querySelector(BADGE));

  assert.equal(window.document.querySelector("#card")!.querySelectorAll(BADGE).length, 1);
  assert.ok(window.document.querySelector("#card")!.querySelector(".flex.items-center.gap-2")!.querySelector(BADGE));
});

test("does not badge a profile card opened from another account", async () => {
  render(`
    <header>
      <span id="other-name" data-user-card-trigger="999">Other</span>
    </header>
  `);
  await settle();

  click("#other-name");
  window.document.body.insertAdjacentHTML("beforeend", card("card", "gng", "gng"));
  await settle();

  assert.equal(window.document.querySelector("#card")!.querySelectorAll(BADGE).length, 0);
});

test("does not trust a display name alone, and drops the badge when the account changes", async () => {
  render(`
    <div id="member" data-user-card-trigger="${DEV}">
      <div><p class="font-semibold">gng</p><p>@gng</p></div>
    </div>
    ${card("imposter", "gng", "imposter")}
  `);
  await settle();

  const imposter = window.document.querySelector("#imposter")!;
  assert.equal(imposter.querySelectorAll(BADGE).length, 0);

  imposter.querySelector(".flex.items-center.gap-2 p")!.textContent = "@gng";
  await waitFor(() => !!imposter.querySelector(BADGE));
  assert.equal(imposter.querySelectorAll(BADGE).length, 1);

  imposter.querySelector(".flex.items-center.gap-2 p")!.textContent = "@imposter";
  await settle();
  assert.equal(imposter.querySelectorAll(BADGE).length, 0);
});
