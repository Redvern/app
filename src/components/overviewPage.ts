import type { BootstrapConfig, UpdateStatus } from "../api/types";
import type { CustomCss } from "../core/customCss";
import type { PluginManager } from "../core/pluginManager";
import type { SettingsStore } from "../settings/settingsStore";
import { button, element, keys, onDispose, settingRow, syncToggle, toggle, type RunAction } from "./primitives";
import { brandIcon, uiIcon, type IconName } from "./icons";
import { openExternal } from "./openExternal";
import { dropdown } from "./dropdown";
import type { ToolboxLocation } from "../api/types";
const locations: Record<ToolboxLocation, string> = {
  titlebar: "Title bar",
  panel: "Next to settings cog",
  profile: "Profile menu",
  hidden: "Hidden"
};
interface OverviewActions {
  navigate(section: string): void;
  commands(): void;
  run: RunAction;
  notify(message: string, level?: "info" | "error"): void;
}
const inviteUrl = "https://flackle.com/invite/AEEA-IEE";
const quickLinks = [["plugins", "Plugins", "Turn features on or off", "plugins"], ["themes", "Themes", "Pick a look for Flackle", "themes"], ["css", "QuickCSS", "Write small style tweaks", "css"]] as const satisfies readonly (readonly [string, string, string, IconName])[];
const toolLinks = [["commands", "Commands", "commands"], ["notifications", "Notification log", "notifications"], ["diagnostics", "Developer", "diagnostics"]] as const satisfies readonly (readonly [string, string, IconName])[];
interface UpdatesApi {
  status(): Promise<UpdateStatus>;
  check(): Promise<UpdateStatus>;
  install(target: "redvern" | "flackle"): Promise<void>;
}
function updatesCard(updates: UpdatesApi, current: { redvern: string; flackle: string }): HTMLElement {
  const card = element("section", "fm-card fm-updates-card");
  const head = element("div", "fm-card-head");
  head.append(element("h3", "fm-card-title", "Updates"), element("p", "fm-card-subtitle", "Redvern and Flackle keep themselves current."));
  card.append(head);
  const rows = new Map<"redvern" | "flackle", { version: HTMLElement; state: HTMLElement; action: HTMLButtonElement }>();
  function paint(status: UpdateStatus): void {
    for (const target of ["redvern", "flackle"] as const) {
      const entry = status[target];
      const row = rows.get(target)!;
      row.action.hidden = true;
      row.state.dataset.ready = "false";
      if (!entry) {
        row.state.textContent = "Not checked yet";
        continue;
      }
      row.version.textContent = `Version ${entry.current || "?"}`;
      if (entry.error) row.state.textContent = "Check failed";
      else if (entry.ready) {
        row.state.textContent = `${entry.latest} ready`;
        row.state.dataset.ready = "true";
        row.action.hidden = false;
      } else if (entry.available) {
        row.state.textContent = `${entry.latest} found`;
        row.state.dataset.ready = "true";
      } else row.state.textContent = "Up to date";
    }
  }
  async function refresh(runCheck: boolean): Promise<void> {
    check.disabled = true;
    check.textContent = runCheck ? "Checking…" : "Check for updates";
    try {
      paint(runCheck ? await updates.check() : await updates.status());
    } catch {
      for (const row of rows.values()) {
        row.state.textContent = "Check failed";
        row.state.dataset.ready = "false";
        row.action.hidden = true;
      }
    } finally {
      check.disabled = false;
      check.textContent = "Check for updates";
    }
  }
  async function install(target: "redvern" | "flackle"): Promise<void> {
    const row = rows.get(target)!;
    row.state.textContent = "Updating…";
    row.action.disabled = true;
    try {
      await updates.install(target);
    } catch {
      row.state.textContent = "Update failed";
      row.action.disabled = false;
    }
  }
  for (const target of ["redvern", "flackle"] as const) {
    const row = element("div", "fm-update-row");
    const name = element("div", "fm-update-name");
    const version = element("span", "", `Version ${target === "redvern" ? current.redvern : current.flackle}`);
    name.append(element("strong", "", target === "redvern" ? "Redvern" : "Flackle"), version);
    const state = element("span", "fm-update-state", "");
    const action = button("Update", () => void install(target), "fm-ghost");
    action.hidden = true;
    const actions = element("div", "fm-update-actions");
    actions.append(state, action);
    row.append(name, actions);
    card.append(row);
    rows.set(target, { version, state, action });
  }
  const check = button("Check for updates", () => void refresh(true), "fm-ghost");
  card.append(check);
  void refresh(false);
  return card;
}
export function overviewPage(manager: PluginManager, store: SettingsStore, customCss: CustomCss, config: Pick<BootstrapConfig, "version" | "hostVersion">, actions: OverviewActions, sync?: () => HTMLElement, updates?: UpdatesApi): HTMLElement {
  const root = element("div", "fm-page fm-overview");
  const hero = element("section", "fm-hero");
  const top = element("div", "fm-hero-top");
  const identity = element("div", "fm-hero-identity");
  const brand = element("div", "fm-brand");
  const name = element("div", "fm-brand-copy");
  name.append(element("h3", "", "Redvern"), element("p", "fm-version", `Version ${config.version} · Flackle ${config.hostVersion}`));
  brand.append(brandIcon(56, "fm-brand-mark"), name);
  const summary = element("p", "fm-summary");
  identity.append(brand, element("p", "fm-tagline", "A cleaner Flackle with plugins, themes and QuickCSS."), summary);
  const tools = element("div", "fm-tools");
  for (const [section, label, icon] of toolLinks) {
    const action = button(label, () => section === "commands" ? actions.commands() : actions.navigate(section), "fm-ghost", icon);
    action.dataset.fmAction = section;
    tools.append(action);
  }
  top.append(identity, tools);
  const quick = element("nav", "fm-quick-grid");
  quick.setAttribute("aria-label", "Redvern sections");
  for (const [section, label, description, icon] of quickLinks) {
    const tile = element("button", "fm-quick-tile");
    tile.type = "button";
    tile.dataset.fmAction = section;
    const iconBox = element("span", "fm-quick-icon");
    iconBox.append(uiIcon(icon, 20));
    const copy = element("span", "fm-quick-copy");
    copy.append(element("strong", "", label), element("span", "", description));
    const arrow = uiIcon("arrow", 16);
    arrow.classList.add("fm-quick-arrow");
    tile.append(iconBox, copy, arrow);
    tile.addEventListener("click", () => actions.navigate(section));
    quick.append(tile);
  }
  hero.append(top, quick);
  root.append(hero);
  const invite = element("section", "fm-invite");
  const inviteText = element("div", "fm-invite-text");
  inviteText.append(element("span", "fm-invite-kicker", "Community"), element("h3", "", "Join our Flackle server"), element("p", "", "Say hi, share your setup and hear what is coming next for Redvern."), element("span", "fm-invite-link", inviteUrl.replace(/^https?:\/\//, "")));
  invite.append(inviteText, button("Join server", () => openExternal(inviteUrl, actions.notify), "fm-primary fm-invite-join", "external"));
  root.append(invite);
  const columns = element("div", "fm-overview-columns");
  const main = element("div", "fm-overview-main");
  const side = element("aside", "fm-overview-side");
  const settings = element("section", "fm-card fm-preferences");
  const settingsHead = element("div", "fm-card-head");
  settingsHead.append(element("h3", "fm-card-title", "Preferences"), element("p", "fm-card-subtitle", "Small changes, saved on this device."));
  settings.append(settingsHead);
  const setting = (id: string, label: string, description: string, value: boolean, save: (checked: boolean) => Promise<void>): HTMLInputElement => {
    const control = toggle(label, value, checked => {
      input.disabled = true;
      void actions.run(() => save(checked), false).then(() => {
        update();
        input.disabled = false;
      });
    });
    const input = control.querySelector("input")!;
    input.id = `fm-overview-${id}`;
    settings.append(settingRow(label, description, control));
    return input;
  };
  const css = setting("css", "Custom CSS", "Apply your saved QuickCSS styles.", store.value.css.enabled, checked => customCss.setEnabled(checked));
  const motion = setting("motion", "Reduced motion", "Turn off every animation and transition throughout Flackle.", manager.status().some(plugin => plugin.id === "reduced-motion" && plugin.active), checked => manager.setEnabled("reduced-motion", checked));
  const location = dropdown("Toolbox location", [{
    options: Object.values(locations)
  }], locations[store.value.toolbox], label => {
    const value = (Object.keys(locations) as ToolboxLocation[]).find(key => locations[key] === label)!;
    void actions.run(() => store.update(settings => {
      settings.toolbox = value;
    }), false);
  });
  settings.append(settingRow("Toolbox location", "Where the Redvern button appears. When hidden, open Redvern from Flackle settings or Ctrl+Shift+V.", location.root));
  main.append(settings);
  const shortcuts = element("section", "fm-card fm-shortcuts-card");
  shortcuts.append(element("h3", "fm-card-title", "Keyboard shortcuts"));
  for (const [label, combination] of [["Open Redvern settings", ["Ctrl", "Shift", "V"]], ["Open command palette", ["Ctrl", "Shift", "P"]]] as const) {
    const row = element("div", "fm-shortcut");
    row.append(element("span", "", label), keys(combination));
    shortcuts.append(row);
  }
  side.append(shortcuts);
  if (updates) side.append(updatesCard(updates, { redvern: config.version, flackle: config.hostVersion }));
  columns.append(main, side);
  root.append(columns);
  if (sync) root.append(sync());
  const update = (): void => {
    const states = manager.status();
    const saved = store.value;
    const themes = saved.themes.filter(theme => theme.enabled).length;
    summary.textContent = `${states.filter(state => state.active).length} of ${manager.plugins.length} ${manager.plugins.length === 1 ? "plugin" : "plugins"} enabled · ${themes ? `${themes} ${themes === 1 ? "theme" : "themes"} active` : "No themes active"}`;
    css.checked = saved.css.enabled;
    syncToggle(css);
    motion.checked = states.some(state => state.id === "reduced-motion" && state.active);
    syncToggle(motion);
    location.value = locations[saved.toolbox];
  };
  const stopPlugins = manager.observeChanges(update);
  const stopSettings = store.observeChanges(update);
  onDispose(root, () => {
    stopPlugins();
    stopSettings();
    location.dispose();
  });
  update();
  return root;
}
