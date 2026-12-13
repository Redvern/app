import type { Bridge } from "../api/types";
import type { PluginManager } from "../core/pluginManager";
import type { SettingsStore } from "../settings/settingsStore";
import { dropdown } from "./dropdown";
import { uiIcon } from "./icons";
import { listSetting } from "./listSetting";
import { button, element, heading, onDispose, settingRow, settingsCog, syncToggle, toggle, type RunAction } from "./primitives";
interface PluginPageState {
  query: string;
  filter: string;
  tags: string[];
}
export function pluginPage(manager: PluginManager, run: RunAction, openSettings: (id: string) => void, state: PluginPageState, restart?: () => Promise<void>, openBookmarks?: () => void): HTMLElement {
  const root = element("div", "fm-page");
  root.append(heading("Plugins", "Client enhancements. Some changes require a restart."));
  const pending = element("section", "fm-restart");
  pending.setAttribute("role", "status");
  pending.append(element("p", "", "Restart Flackle to apply your plugin changes."));
  if (restart) {
    const action = button("Restart Flackle", () => {
      action.disabled = true;
      void run(restart, false).then(() => {
        action.disabled = false;
      });
    });
    pending.append(action);
  }
  pending.hidden = !manager.pendingRestart;
  root.append(pending);
  const search = element("input", "fm-input");
  search.type = "search";
  search.placeholder = "Search plugins…";
  search.setAttribute("aria-label", "Search plugins");
  search.value = state.query;
  const filter = dropdown("Filter plugins", [{
    options: ["All", "Enabled", "Disabled"]
  }], state.filter, value => {
    state.filter = value;
    applyFilters();
  });
  const tags = [...new Set(manager.plugins.flatMap(plugin => plugin.tags ?? []))].sort();
  const tagFilter = dropdown("Filter by tag", [{
    options: ["All tags", ...tags]
  }], state.tags[0] ?? "All tags", value => {
    state.tags = value === "All tags" ? [] : [value];
    applyFilters();
  });
  const clear = element("button", "fm-search-clear");
  clear.type = "button";
  clear.setAttribute("aria-label", "Clear search");
  clear.append(uiIcon("close", 14));
  clear.hidden = !search.value;
  clear.addEventListener("click", () => {
    state.query = search.value = "";
    clear.hidden = true;
    applyFilters();
    search.focus();
  });
  const searchBox = element("div", "fm-search-box");
  searchBox.append(search, clear);
  const tools = element("div", "fm-search-row");
  tools.append(searchBox, filter.root);
  if (tags.length) tools.append(tagFilter.root);
  const list = element("div", "fm-plugin-list");
  const plugins = manager.plugins.sort((a, b) => a.name.localeCompare(b.name));
  const cards = new Map<string, HTMLElement>();
  const inputs = new Map<string, HTMLInputElement>();
  const errors = new Map<string, HTMLElement>();
  const notices = new Map<string, HTMLElement>();
  const status = new Map(manager.status().map(state => [state.id, state]));
  const applyFilters = (): void => {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const plugin of plugins) {
      const active = status.get(plugin.id)?.enabled ?? false;
      const visible = `${plugin.name} ${plugin.description} ${(plugin.tags ?? []).join(" ")}`.toLowerCase().includes(query) && (filter.value === "All" || filter.value === "Enabled" && active || filter.value === "Disabled" && !active) && (!state.tags.length || state.tags.some(tag => plugin.tags?.includes(tag)));
      const card = cards.get(plugin.id)!;
      card.hidden = !visible;
      if (visible) count++;
    }
    empty.hidden = count > 0;
  };
  for (const plugin of plugins) {
    const required = plugin.required === true;
    const control = required ? null : toggle(`Enable ${plugin.name}`, status.get(plugin.id)?.enabled ?? false, checked => {
      const input = control?.querySelector("input");
      if (!input) return;
      input.style.pointerEvents = "none";
      const slow = setTimeout(() => {
        input.disabled = true;
      }, 400);
      void run(() => manager.setEnabled(plugin.id, checked), false).then(() => {
        clearTimeout(slow);
        input.disabled = false;
        input.style.removeProperty("pointer-events");
        applyFilters();
      });
    }, "Md");
    const card = element("section", "fm-plugin-card");
    card.dataset.plugin = plugin.id;
    const head = element("div", "fm-plugin-head");
    const controls = element("div", "fm-plugin-controls");
    if (plugin.id === "bookmarks" && openBookmarks) controls.append(button("View saved messages", openBookmarks, "fm-ghost"));
    if (plugin.settings && Object.keys(plugin.settings).length) controls.append(settingsCog(`Settings for ${plugin.name}`, () => openSettings(plugin.id)));
    if (required) {
      const alwaysOn = element("span", "fm-plugin-required", "Always on");
      alwaysOn.title = `${plugin.name} is always on.`;
      controls.append(alwaysOn);
    } else if (control) {
      controls.append(control);
    }
    head.append(element("h3", "", plugin.name), controls);
    card.append(head, element("p", "fm-plugin-description", plugin.description));
    if (plugin.tags?.length) card.append(element("p", "fm-plugin-tags", plugin.tags.join(" · ")));
    const error = element("p", "fm-error", status.get(plugin.id)?.error ?? "");
    card.append(error);
    const notice = element("p", "fm-hint");
    notice.hidden = true;
    card.append(notice);
    notices.set(plugin.id, notice);
    if (control) inputs.set(plugin.id, control.querySelector("input")!);
    errors.set(plugin.id, error);
    cards.set(plugin.id, card);
    list.append(card);
  }
  const empty = element("div", "fm-empty", "No plugins match your search.");
  empty.append(button("Clear filters", () => {
    state.query = search.value = "";
    clear.hidden = true;
    state.filter = filter.value = "All";
    state.tags = [];
    tagFilter.value = "All tags";
    applyFilters();
  }));
  list.append(empty);
  search.addEventListener("input", () => {
    state.query = search.value;
    clear.hidden = !search.value;
    applyFilters();
  });
  const update = (): void => {
    for (const entry of manager.status()) {
      status.set(entry.id, entry);
      const input = inputs.get(entry.id);
      if (input) {
        input.checked = entry.enabled;
        syncToggle(input);
      }
      const error = errors.get(entry.id);
      if (error) error.textContent = entry.error ?? "";
      const notice = notices.get(entry.id);
      if (notice) {
        notice.hidden = !entry.pendingRestart;
        notice.textContent = entry.enabled ? "Changes apply after restart" : "Disabled after restart";
      }
    }
    pending.hidden = !manager.pendingRestart;
    applyFilters();
  };
  const stop = manager.observeChanges(update);
  onDispose(root, () => {
    stop();
    filter.dispose();
    tagFilter.dispose();
  });
  root.append(tools, list);
  update();
  return root;
}
export function pluginSettings(manager: PluginManager, store: SettingsStore, id: string, run: RunAction, tools: Pick<Bridge, "fetchSound"> = {}): HTMLElement {
  const plugin = manager.plugins.find(entry => entry.id === id);
  if (!plugin?.settings) throw new Error("Plugin has no configurable settings");
  const root = element("div", "fm-plugin-settings");
  root.append(element("p", "fm-plugin-summary", plugin.description), element("p", "fm-plugin-meta", `Version ${plugin.version} · ${plugin.author}`));
  for (const [key, definition] of Object.entries(plugin.settings)) {
    const value = store.plugin(id)?.values[key] ?? definition.default;
    const save = (next: string | number | boolean, input: HTMLInputElement): void => {
      input.disabled = true;
      void run(() => manager.setSetting(id, key, next), false).then(success => {
        if (!success) {
          if (typeof value === "boolean") input.checked = Boolean(store.plugin(id)?.values[key] ?? value);else input.value = String(store.plugin(id)?.values[key] ?? value);
        }
        syncToggle(input);
        input.disabled = false;
        message.textContent = success ? manager.pendingRestart ? "Saved. Restart Flackle to apply changes." : "Saved" : "Unable to save. Check the notification log.";
      });
    };
    const persist = (next: string | number | boolean): void => {
      void run(() => manager.setSetting(id, key, next), false).then(success => {
        message.textContent = success ? manager.pendingRestart ? "Saved. Restart Flackle to apply changes." : "Saved" : "Unable to save. Check the notification log.";
      });
    };
    const status = (text: string): void => {
      message.textContent = text;
    };
    if (definition.render) {
      root.append(definition.render(value, persist, status, tools));
      continue;
    }
    if (definition.list) {
      root.append(listSetting(definition.label, definition.list, value, `${id}-${key}.json`, persist, status));
      continue;
    }
    let control: HTMLElement;
    if (definition.options) {
      const select = dropdown(definition.label, [{
        options: definition.options
      }], String(value), next => {
        void run(() => manager.setSetting(id, key, next), false).then(success => {
          if (!success) select.value = String(store.plugin(id)?.values[key] ?? value);
          message.textContent = success ? manager.pendingRestart ? "Saved. Restart Flackle to apply changes." : "Saved" : "Unable to save. Check the notification log.";
        });
      });
      control = select.root;
    } else if (typeof value === "boolean") {
      const switchControl = toggle(definition.label, value, checked => save(checked, switchControl.querySelector("input")!));
      switchControl.querySelector("input")!.id = `fm-setting-${id}-${key}`;
      control = switchControl;
    } else {
      const input = element("input", "fm-input");
      input.type = typeof value === "number" ? "number" : "text";
      input.value = String(value);
      input.id = `fm-setting-${id}-${key}`;
      input.setAttribute("aria-label", definition.label);
      if (definition.min !== undefined) input.min = String(definition.min);
      if (definition.max !== undefined) input.max = String(definition.max);
      input.addEventListener("change", () => save(input.type === "number" ? input.valueAsNumber : input.value, input));
      control = input;
    }
    root.append(settingRow(definition.label, "", control));
  }
  const message = element("p", "fm-muted");
  message.setAttribute("role", "status");
  root.append(message);
  return root;
}
