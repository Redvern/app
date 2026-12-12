import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import type { Bridge, Plugin, PluginApi } from "../src/api/types";
import { pluginPage } from "../src/components/pluginPage";
import { PluginManager } from "../src/core/pluginManager";
import { defaults } from "../src/settings/schema";
import { SettingsStore } from "../src/settings/settingsStore";

const bridge: Bridge = {
  save: async () => {},
  style: async () => {}
};

function requiredPlugin(start: () => void): Plugin {
  return {
    id: "developer-badge",
    name: "Developer badge",
    description: "Shows the Redvern developer badge next to the Redvern developers' names.",
    version: "1.1.5",
    author: "redvern",
    tags: ["Chat"],
    required: true,
    start
  };
}

function managerFor(plugin: Plugin): PluginManager {
  const initial = defaults();
  initial.plugins[plugin.id] = {
    enabled: false,
    values: {}
  };
  const manager = new PluginManager(new SettingsStore(initial, bridge), bridge, () => ({} as PluginApi));
  manager.register(plugin);
  return manager;
}

test("starts a required plugin when the saved state says off", async () => {
  let starts = 0;
  const manager = managerFor(requiredPlugin(() => {
    starts += 1;
  }));
  await manager.initialize();
  const state = manager.status().find(entry => entry.id === "developer-badge")!;
  assert.equal(starts, 1);
  assert.equal(state.enabled, true);
  assert.equal(state.active, true);
});

test("refuses to disable a required plugin", async () => {
  let starts = 0;
  const manager = managerFor(requiredPlugin(() => {
    starts += 1;
  }));
  await manager.initialize();
  await assert.rejects(manager.setEnabled("developer-badge", false), /always on/i);
  const state = manager.status().find(entry => entry.id === "developer-badge")!;
  assert.equal(starts, 1);
  assert.equal(state.enabled, true);
  assert.equal(state.active, true);
});

test("shows a required plugin as always on without a toggle", async () => {
  const window = new Window({ url: "https://flackle.com/app" });
  Object.assign(globalThis, {
    window,
    document: window.document,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    SVGElement: window.SVGElement
  });
  const manager = managerFor(requiredPlugin(() => {}));
  await manager.initialize();
  const page = pluginPage(manager, async operation => {
    await operation();
    return true;
  }, () => {}, {
    query: "",
    filter: "All",
    tags: []
  });
  assert.equal(page.querySelectorAll('.fm-plugin-card input[type="checkbox"]').length, 0);
  assert.equal(page.querySelector(".fm-plugin-required")?.textContent, "Always on");
});
