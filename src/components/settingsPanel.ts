import type { BootstrapConfig, Bridge, UpdateStatus } from "../api/types";
import type { Extensions } from "../api/extensions";
import type { CustomCss } from "../core/customCss";
import type { PluginManager } from "../core/pluginManager";
import type { Themes } from "../core/themes";
import type { SettingsStore } from "../settings/settingsStore";
import { log } from "../utils/logger";
import css from "../styles/settings.css";
import { createToolbox } from "./toolbox";
import { SettingsIntegration } from "./settingsIntegration";
import { openModal } from "./modal";
import { pluginPage, pluginSettings } from "./pluginPage";
import { bookmarksPage } from "./bookmarkPage";
import { overviewPage } from "./overviewPage";
import { CloudSync } from "../core/sync";
import { createExternalQuickCss } from "./quickCssExternal";
import { closeQuickCss, openQuickCss } from "./quickCssWindow";
import { syncSection } from "./syncSection";
import { themePage } from "./themePage";
import { button, element, heading, settingRow, type RunAction } from "./primitives";
export async function createSettingsPanel(manager: PluginManager, store: SettingsStore, customCss: CustomCss, themes: Themes, config: BootstrapConfig, bridge: Bridge, extensions: Extensions): Promise<{
  open(): void;
  dispose(): Promise<void>;
}> {
  await bridge.style("settings-ui", css);
  const sync = bridge.sync ? new CloudSync({
    sync: bridge.sync.bind(bridge)
  }, store) : undefined;
  const external = bridge.quickCss ? createExternalQuickCss({
    quickCss: bridge.quickCss.bind(bridge)
  }, store, customCss) : undefined;
  const pluginFilters = {
    query: "",
    filter: "All",
    tags: [] as string[]
  };
  const run: RunAction = async (operation, refresh = true) => {
    try {
      await operation();
      if (refresh) integration.refresh();
      return true;
    } catch (error) {
      log("settings", "Change failed", error);
      extensions.notices.notify(error instanceof Error ? error.message : String(error), "error");
      if (refresh) integration.refresh();
      return false;
    }
  };
  const runtime = config.runtime ?? (window.__TAURI_INTERNALS__ ? "Tauri / WebView2" : "Browser extension");
  const diagnostic = (): Record<string, unknown> => ({
    version: config.version,
    flackle: config.hostVersion,
    runtime,
    origin: location.origin,
    plugins: manager.status(),
    commands: extensions.commands.count,
    performance: window.__REDVERN__?.metrics(),
    themes: store.value.themes.map(theme => ({
      name: theme.name,
      enabled: theme.enabled
    }))
  });
  let closeModal: (() => void) | undefined;
  const openPluginSettings = (id: string): void => {
    const plugin = manager.plugins.find(entry => entry.id === id);
    if (!plugin) return;
    closeModal?.();
    closeModal = openModal(document.querySelector('[role="dialog"][aria-label="Settings"]') ?? document.body, plugin.name, pluginSettings(manager, store, id, run, {
      ...(bridge.fetchSound ? {
        fetchSound: bridge.fetchSound
      } : {})
    }), () => {
      closeModal = undefined;
    });
  };
  const render = (section: string): HTMLElement => {
    closeModal?.();
    if (section === "plugins") return pluginPage(manager, run, openPluginSettings, pluginFilters, bridge.restart, () => {
      closeModal?.();
      closeModal = openModal(document.querySelector('[role="dialog"][aria-label="Settings"]') ?? document.body, "Bookmarks", bookmarksPage(), () => {
        closeModal = undefined;
      });
    });
    if (section === "css" || section === "themes") return themePage(section, themes, customCss, store, run, external && (() => external.open()));
    if (section === "overview") return overviewPage(manager, store, customCss, config, {
      navigate: section => integration.activate(section),
      commands: () => extensions.commands.open(),
      notify: (message, level) => extensions.notices.notify(message, level),
      run
    }, sync && (() => syncSection(sync, store, run, message => extensions.notices.notify(message))), bridge.update && {
      status: () => bridge.update!({ op: "status" }) as Promise<UpdateStatus>,
      check: () => bridge.update!({ op: "check" }) as Promise<UpdateStatus>,
      install: target => bridge.update!({ op: "install", target }).then(() => undefined)
    });
    const root = element("div", "fm-page");
    if (section === "notifications") {
      root.append(heading("Notification Log", "Recent Redvern notifications for this session. Flackle notifications are untouched."));
      const list = element("section", "fm-log");
      for (const notice of [...extensions.notices.entries].reverse()) {
        const row = element("div", "fm-log-entry");
        row.dataset.level = notice.level;
        const time = element("time", "", new Date(notice.time).toLocaleTimeString());
        time.dateTime = notice.time;
        row.append(element("p", "", notice.message), time);
        list.append(row);
      }
      if (!extensions.notices.entries.length) {
        const empty = element("div", "fm-empty");
        empty.append(element("p", "fm-empty-title", "No notifications yet"), element("p", "", "Messages from Redvern and its plugins will appear here."));
        list.append(empty);
      }
      root.append(list);
    } else if (section === "diagnostics") {
      root.append(heading("Developer", "Runtime health and compatibility information."));
      const copy = button("Copy diagnostics", () => void run(async () => {
        await navigator.clipboard.writeText(JSON.stringify(diagnostic(), null, 2));
        const label = copy.querySelector("[class*=labelText]") ?? copy;
        label.textContent = "Copied";
        setTimeout(() => {
          label.textContent = "Copy diagnostics";
        }, 2000);
      }, false));
      const actions = element("div", "fm-actions");
      actions.append(copy, button("Command palette", () => extensions.commands.open(), "fm-ghost", "commands"));
      const states = manager.status();
      const metrics = window.__REDVERN__?.metrics();
      const values: [string, string][] = [["Redvern", config.version], ["Flackle", config.hostVersion], ["Runtime", runtime], ["Origin", location.origin], ["Startup", metrics?.startupMs == null ? "—" : `${metrics.startupMs.toFixed(1)} ms`], ["Plugins", `${states.filter(state => state.active).length} active of ${states.length}`], ["Commands", String(extensions.commands.count)], ["Themes", `${store.value.themes.filter(theme => theme.enabled).length} active of ${store.value.themes.length}`], ["DOM observer", metrics?.dom ? `${metrics.dom.batches} batches · ${metrics.dom.queries} queries · ${metrics.dom.attachments} attachments` : "—"]];
      const list = element("dl", "fm-facts");
      for (const [label, value] of values) list.append(element("dt", "", label), element("dd", "", value));
      const failures = states.filter(state => state.error);
      root.append(actions, list);
      if (failures.length) {
        const errors = element("section", "fm-section");
        errors.append(element("h3", "fm-section-title", "Plugin errors"));
        for (const failure of failures) errors.append(settingRow(manager.plugins.find(plugin => plugin.id === failure.id)?.name ?? failure.id, failure.error ?? ""));
        root.append(errors);
      }
      root.append(element("p", "fm-hint", "Run the installer with the status or verify command for native validation."));
    }
    return root;
  };
  const integration = new SettingsIntegration([{
    id: "overview",
    label: "Redvern"
  }, {
    id: "plugins",
    label: "Plugins"
  }, {
    id: "themes",
    label: "Themes"
  }, {
    id: "css",
    label: "QuickCSS"
  }, {
    id: "notifications",
    label: "Notification Log"
  }, {
    id: "diagnostics",
    label: "Developer"
  }], render);
  const open = (section = "overview"): void => {
    void integration.open(section).catch(error => {
      log("settings", "Native integration failed", error);
      extensions.notices.notify(String(error), "error");
    });
  };
  const toolbox = createToolbox(manager, store, customCss, themes, open, () => extensions.commands.open(), bridge.restart, config.version);
  const shortcut = (event: KeyboardEvent): void => {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyV") {
      event.preventDefault();
      open();
    }
  };
  window.addEventListener("keydown", shortcut);
  const unregister = extensions.commands.register("core", {
    id: "open-settings",
    label: "Open Redvern settings",
    description: "Manage plugins, themes and QuickCSS",
    icon: "overview",
    run: () => open()
  });
  const unregisterCss = extensions.commands.register("core", {
    id: "open-quickcss",
    label: "Open QuickCSS editor",
    description: external ? "Edit your custom CSS in VS Code or Notepad. Changes apply when you save." : "Edit your custom CSS in a floating window.",
    icon: "css",
    run: () => external ? external.open() : openQuickCss(store, customCss)
  });
  const unregisterInside = external ? extensions.commands.register("core", {
    id: "open-quickcss-inside",
    label: "Edit QuickCSS inside Flackle",
    description: "Open the small editor over Flackle.",
    icon: "css",
    run: () => openQuickCss(store, customCss)
  }) : undefined;
  return {
    open: () => open(),
    async dispose() {
      closeModal?.();
      unregister();
      unregisterCss();
      unregisterInside?.();
      external?.dispose();
      closeQuickCss();
      window.removeEventListener("keydown", shortcut);
      toolbox.dispose();
      integration.dispose();
      await bridge.style("settings-ui", "");
    }
  };
}
