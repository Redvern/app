import type { BootstrapConfig } from "../api/types";
import type { CustomCss } from "../core/customCss";
import type { PluginManager } from "../core/pluginManager";
import type { SettingsStore } from "../settings/settingsStore";
import { button, element, keys, onDispose, settingRow, syncToggle, toggle, type RunAction } from "./primitives";
import { brandIcon } from "./icons";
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
export function overviewPage(manager: PluginManager, store: SettingsStore, customCss: CustomCss, config: Pick<BootstrapConfig, "version" | "hostVersion">, actions: OverviewActions, sync?: () => HTMLElement): HTMLElement {
  const root = element("div", "fm-page fm-overview");
  const header = element("section", "fm-section fm-identity");
  const brand = element("div", "fm-brand");
  const name = element("div");
  name.append(element("h3", "", "Jewckle"), element("p", "fm-version", `Version ${config.version} · Flackle ${config.hostVersion}`));
  brand.append(brandIcon(48, "fm-brand-mark"), name);
  const summary = element("p", "fm-summary");
  const actionsRow = element("div", "fm-actions");
  const tools = element("div", "fm-actions fm-tools");
  const links = [["plugins", "Plugins", ""], ["themes", "Themes", ""], ["css", "QuickCSS", ""], ["commands", "Commands", "fm-ghost"], ["notifications", "Notification log", "fm-ghost"], ["diagnostics", "Developer", "fm-ghost"]] as const;
  for (const [section, label, variant] of links) {
    const action = button(label, () => section === "commands" ? actions.commands() : actions.navigate(section), `fm-quick-action ${variant}`, section);
    action.dataset.fmAction = section;
    (variant ? tools : actionsRow).append(action);
  }
  const top = element("div", "fm-identity-top");
  top.append(brand, tools);
  header.append(top, summary, actionsRow);
  root.append(header);
  const invite = element("section", "fm-invite");
  const inviteText = element("div", "fm-invite-text");
  inviteText.append(element("h3", "", "Join our Flackle server"), element("p", "", "Say hi, share your setup and hear what is coming next for Jewckle."), element("span", "fm-invite-link", inviteUrl.replace(/^https?:\/\//, "")));
  invite.append(inviteText, button("Join server", () => openExternal(inviteUrl, actions.notify), "fm-primary", "external"));
  root.append(invite);
  const settings = element("section", "fm-section");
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
  settings.append(settingRow("Toolbox location", "Where the Jewckle button appears. When hidden, open Jewckle from Flackle settings or Ctrl+Shift+V.", location.root));
  root.append(settings);
  if (sync) root.append(sync());
  const shortcuts = element("section", "fm-section fm-shortcuts");
  shortcuts.append(element("h3", "fm-section-title", "Keyboard shortcuts"));
  for (const [label, combination] of [["Open Jewckle settings", ["Ctrl", "Shift", "V"]], ["Open command palette", ["Ctrl", "Shift", "P"]]] as const) shortcuts.append(settingRow(label, "", keys(combination)));
  root.append(shortcuts);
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
