import type { Bridge } from "../api/types";
import type { SettingsStore } from "../settings/settingsStore";
import redvern from "../themes/redvern.css";
import modTheme from "../themes/modTheme.css";
import midnight from "../themes/midnight.css";
import forest from "../themes/forest.css";
import rose from "../themes/rose.css";
import sand from "../themes/sand.css";
import compact from "../themes/compact.css";
export const REDVERN_THEME_ID = "preset-redvern";
export const presets = [{
  id: REDVERN_THEME_ID,
  name: "Redvern",
  css: redvern
}, {
  id: "preset-liquid-glass",
  name: "Liquid Glass",
  css: modTheme
}, {
  id: "preset-midnight",
  name: "Midnight",
  css: midnight
}, {
  id: "preset-forest",
  name: "Forest",
  css: forest
}, {
  id: "preset-rose",
  name: "Rose",
  css: rose
}, {
  id: "preset-sand",
  name: "Sand",
  css: sand
}, {
  id: "preset-compact",
  name: "Compact",
  css: compact
}];
export class Themes {
  constructor(private readonly store: SettingsStore, private readonly bridge: Bridge) {}
  async apply(): Promise<void> {
    await this.bridge.style("themes", this.store.value.themes.filter(theme => theme.enabled).map(theme => presets.find(preset => preset.id === theme.id)?.css ?? theme.css).join("\n"));
  }
  async importFile(file: File): Promise<void> {
    if (!file.name.toLowerCase().endsWith(".css") || file.size > 524288) throw new Error("Choose a CSS theme up to 512 KiB");
    const css = await file.text();
    await this.store.update(settings => {
      settings.themes.push({
        id: `theme-${crypto.randomUUID()}`,
        name: file.name,
        enabled: true,
        css
      });
    });
    await this.apply();
  }
  async addPreset(id: string): Promise<void> {
    const preset = presets.find(entry => entry.id === id);
    if (!preset) throw new Error("Preset not found");
    await this.store.update(settings => {
      if (!settings.themes.some(theme => theme.id === id)) settings.themes.push({
        ...preset,
        enabled: true
      });
    });
    await this.apply();
  }
  async setEnabled(id: string, enabled: boolean): Promise<void> {
    await this.store.update(settings => {
      const theme = settings.themes.find(entry => entry.id === id);
      if (!theme) throw new Error("Theme not found");
      theme.enabled = enabled;
    });
    await this.apply();
  }
  async remove(id: string): Promise<void> {
    await this.store.update(settings => {
      settings.themes = settings.themes.filter(theme => theme.id !== id);
    });
    await this.apply();
  }
  dispose(): Promise<void> {
    return this.bridge.style("themes", "");
  }
}
