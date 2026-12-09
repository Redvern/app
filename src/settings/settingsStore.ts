import type { Bridge, PluginSettings, Settings } from "../api/types";
import { validateSettings } from "./schema";
import { log } from "../utils/logger";
export class SettingsStore {
  private state: Settings;
  private pending: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<() => void>();
  constructor(initial: unknown, private readonly bridge: Bridge) {
    this.state = validateSettings(initial);
  }
  get value(): Settings {
    return structuredClone(this.state);
  }
  observeChanges(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  plugin(id: string): PluginSettings | undefined {
    const value = this.state.plugins[id];
    return value ? structuredClone(value) : undefined;
  }
  update(change: (settings: Settings) => void): Promise<void> {
    const operation = this.pending.then(async () => {
      const next = this.value;
      change(next);
      const validated = validateSettings(next);
      if (JSON.stringify(validated) === JSON.stringify(this.state)) return;
      await this.bridge.save(validated);
      this.state = validated;
      for (const listener of this.listeners) {
        try {
          listener();
        } catch (error) {
          log("settings", "View update failed", error);
        }
      }
    });
    this.pending = operation.catch(() => undefined);
    return operation;
  }
}
