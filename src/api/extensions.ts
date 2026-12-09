import type { PluginApi, ResourceScope } from "./types";
import { Commands } from "./commands";
import { ContextMenus } from "./contextMenu";
import { DomObserver } from "./dom";
import { Notifications } from "./notifications";
import { Patcher } from "./patcher";
import { log } from "../utils/logger";
export class Extensions {
  readonly notices = new Notifications();
  readonly commands = new Commands(this.notices);
  private readonly contexts = new ContextMenus(this.notices);
  private readonly dom = new DomObserver();
  private readonly patcher = new Patcher();
  private readonly routes = new Set<(path: string) => void>();
  private readonly navigation: EventTarget | undefined = Reflect.get(window, "navigation") instanceof EventTarget ? Reflect.get(window, "navigation") as EventTarget : undefined;
  private path = location.pathname;
  private readonly route = (): void => {
    if (location.pathname === this.path) return;
    this.path = location.pathname;
    for (const listener of this.routes) {
      try {
        listener(this.path);
      } catch (error) {
        log("routes", "Route listener failed", error);
      }
    }
  };
  private observeRoute(listener: (path: string) => void): () => void {
    if (!this.routes.size) {
      window.addEventListener("popstate", this.route);
      window.addEventListener("hashchange", this.route);
      this.navigation?.addEventListener("navigatesuccess", this.route);
    }
    this.routes.add(listener);
    return () => {
      this.routes.delete(listener);
      if (!this.routes.size) {
        window.removeEventListener("popstate", this.route);
        window.removeEventListener("hashchange", this.route);
        this.navigation?.removeEventListener("navigatesuccess", this.route);
      }
    };
  }
  get metrics(): Readonly<{
    batches: number;
    queries: number;
    attachments: number;
  }> {
    return {
      ...this.dom.metrics
    };
  }
  scope(owner: string, resources: ResourceScope): PluginApi {
    return {
      notify: (message, level, options) => this.notices.notify(message, level, options),
      command: command => resources.add(this.commands.register(owner, command)),
      contextMenu: action => resources.add(this.contexts.register(owner, action)),
      observe: (selector, attach) => resources.add(this.dom.observe(selector, attach)),
      onRoute: listener => resources.add(this.observeRoute(listener)),
      patch: (target, key, wrap) => resources.add(this.patcher.patch(target, key, wrap))
    };
  }
  dispose(): void {
    window.removeEventListener("popstate", this.route);
    window.removeEventListener("hashchange", this.route);
    this.navigation?.removeEventListener("navigatesuccess", this.route);
    this.routes.clear();
    this.commands.dispose();
    this.contexts.dispose();
    this.dom.dispose();
    this.notices.dispose();
  }
}
