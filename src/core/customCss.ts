import type { Bridge } from "../api/types";
import type { SettingsStore } from "../settings/settingsStore";
export class CustomCss {
  constructor(private readonly store: SettingsStore, private readonly bridge: Bridge) {}
  apply(): Promise<void> {
    const css = this.store.value.css;
    return this.bridge.style("custom-css", css.enabled ? css.text : "");
  }
  async setText(text: string): Promise<void> {
    await this.store.update(settings => {
      settings.css.text = text;
    });
    await this.apply();
  }
  async setEnabled(enabled: boolean): Promise<void> {
    await this.store.update(settings => {
      settings.css.enabled = enabled;
    });
    await this.apply();
  }
  async importFile(file: File): Promise<void> {
    if (!file.name.toLowerCase().endsWith(".css") || file.size > 524288) throw new Error("Choose a CSS file up to 512 KiB");
    const text = await file.text();
    await this.store.update(settings => {
      settings.css = {
        enabled: true,
        text,
        filename: file.name
      };
    });
    await this.apply();
  }
  remove(): Promise<void> {
    return this.bridge.style("custom-css", "");
  }
}
