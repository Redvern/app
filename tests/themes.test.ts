import assert from "node:assert/strict";
import { test } from "node:test";
import type { Bridge, Settings } from "../src/api/types";
import { presets, Themes } from "../src/core/themes";
import { SettingsStore } from "../src/settings/settingsStore";

test("enabling a built-in theme replaces other enabled presets", async () => {
  const applied: string[] = [];
  const bridge: Bridge = {
    save: async () => undefined,
    style: async (_id, text) => { applied.push(text); }
  };
  const saved: Settings = {
    schema: 1,
    plugins: {},
    css: { enabled: false, text: "", filename: "QuickCSS.css" },
    themes: ["preset-midnight", "preset-forest", "preset-ocean"].map(id => {
      const preset = presets.find(entry => entry.id === id)!;
      return { ...preset, enabled: id !== "preset-ocean" };
    }),
    toolbox: "titlebar"
  };
  const store = new SettingsStore(saved, bridge);
  const themes = new Themes(store, bridge);

  await themes.setEnabled("preset-ocean", true);

  assert.deepEqual(store.value.themes.filter(theme => theme.enabled).map(theme => theme.id), ["preset-ocean"]);
  assert.match(applied.at(-1) ?? "", /#57d6c8/);
  assert.doesNotMatch(applied.at(-1) ?? "", /#0c0d16|#2f3554/);
});
