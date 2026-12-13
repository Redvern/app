import plugins from "virtual:plugins";
import type { BootstrapConfig, Bridge, RuntimeHandle } from "./api/types";
import { createSettingsPanel } from "./components/settingsPanel";
import { CustomCss } from "./core/customCss";
import { startAccountMenu } from "./components/accountMenu";
import { PluginManager } from "./core/pluginManager";
import { SettingsStore } from "./settings/settingsStore";
import { log } from "./utils/logger";
import { Extensions } from "./api/extensions";
import { Themes } from "./core/themes";
import { mobileMode } from "./core/mobileMode";
import { startDeveloperBadge } from "./core/developerBadge";
import { Resources } from "./core/resources";
export type Call = <T = void>(method: string, payload: unknown, timeout?: number) => Promise<T>;
export function bootstrap(config: BootstrapConfig, send: (request: {
  id: number;
  method: string;
  payload: unknown;
}) => void, connect: (call: Call) => Bridge): void {
  if (window.__REDVERN__) return;
  const startedAt = performance.now();
  let startupMs: number | null = null;
  let sequence = 0;
  const pending = new Map<number, {
    resolve(result: unknown): void;
    reject(error: Error): void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  const call = <T = void,>(method: string, payload: unknown, timeout = 10000): Promise<T> => new Promise<T>((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Redvern launcher is not responding"));
    }, timeout);
    pending.set(id, {
      resolve: result => resolve(result as T),
      reject,
      timer
    });
    try {
      send({
        id,
        method,
        payload
      });
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(error);
    }
  });
  const bridge = connect(call);
  const store = new SettingsStore(config.settings, bridge);
  let extensions: Extensions | undefined;
  const manager = new PluginManager(store, bridge, (owner, resources) => {
    if (!extensions) throw new Error("Extension services are not initialized");
    return extensions.scope(owner, resources);
  });
  for (const plugin of plugins) {
    try {
      manager.register(plugin);
    } catch (error) {
      log("core", "Plugin registration failed", error);
    }
  }
  const customCss = new CustomCss(store, bridge);
  const themes = new Themes(store, bridge);
  let panel: Awaited<ReturnType<typeof createSettingsPanel>> | undefined;
  const mobile = new Resources("mobile", bridge);
  const stopAccountMenu = startAccountMenu();
  let stopped = false;
  let release: (() => void) | undefined;
  let stopBadge: (() => void) | undefined;
  const handle: RuntimeHandle = {
    ready: false,
    version: config.version,
    hostVersion: config.hostVersion,
    session: config.session,
    plugins: () => manager.status(),
    metrics: () => ({
      startupMs,
      dom: extensions?.metrics ?? null
    }),
    resolve(id, error, result) {
      const request = pending.get(id);
      if (!request) return;
      pending.delete(id);
      clearTimeout(request.timer);
      if (error) request.reject(new Error(error));else request.resolve(result);
    },
    openSettings() {
      panel?.open();
    },
    async shutdown() {
      stopped = true;
      release?.();
      await initialization.catch(error => log("core", "Stopping incomplete initialization", error));
      await manager.shutdown();
      await mobile.dispose();
      stopBadge?.();
      stopAccountMenu();
      await customCss.remove();
      await themes.dispose();
      await panel?.dispose();
      extensions?.dispose();
      window.removeEventListener("pagehide", pagehide);
      for (const request of pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error("Redvern stopped"));
      }
      pending.clear();
      delete window.__REDVERN__;
      delete window.__REDVERN_CONFIG__;
    }
  };
  window.__REDVERN__ = handle;
  const pagehide = (): void => {
    handle.ready = false;
    void handle.shutdown().catch(error => log("core", "Shutdown failed", error));
  };
  window.addEventListener("pagehide", pagehide);
  const initialization = (async () => {
    if (!document.body) await new Promise<void>(resolve => document.addEventListener("DOMContentLoaded", () => resolve(), {
      once: true
    }));
    try {
      stopBadge = startDeveloperBadge();
    } catch (error) {
      log("core", "Developer badge failed", error);
    }
    await themes.apply();
    await customCss.apply();
    if (!document.querySelector('button[aria-label="Settings"]')) await new Promise<void>(resolve => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('button[aria-label="Settings"]')) release?.();
      });
      release = () => {
        observer.disconnect();
        resolve();
      };
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    });
    if (stopped) return;
    extensions = new Extensions();
    if (config.mobileMode !== false) await mobileMode(extensions.scope("mobile", mobile), mobile).catch(error => log("mobile", "Mobile layout failed", error));
    await manager.initialize();
    panel = await createSettingsPanel(manager, store, customCss, themes, config, bridge, extensions);
    handle.ready = true;
    startupMs = performance.now() - startedAt;
    log("core", `Loaded ${config.version} in Flackle ${config.hostVersion}`);
  })();
  void initialization.catch(error => {
    log("core", "Initialization failed", error);
  });
}
