import type { IconName } from "../components/icons";
import type { PopupMenuItem } from "../components/popupMenu";
export type SettingValue = string | number | boolean;
export interface PluginSettings {
  enabled: boolean;
  values: Record<string, SettingValue>;
}
export interface Settings {
  schema: 1;
  plugins: Record<string, PluginSettings>;
  css: {
    enabled: boolean;
    text: string;
    filename: string;
  };
  themes: {
    id: string;
    name: string;
    enabled: boolean;
    css: string;
  }[];
  toolbox: ToolboxLocation;
}
export type ToolboxLocation = "titlebar" | "panel" | "profile" | "hidden";
export interface UpdateEntry {
  current: string;
  latest: string;
  available: boolean;
  ready: boolean;
  file?: string;
  url?: string;
  page?: string;
  error?: string;
}
export interface UpdateStatus {
  checkedAt?: string;
  redvern?: UpdateEntry;
  flackle?: UpdateEntry;
}
export interface Bridge {
  save(settings: Settings): Promise<void>;
  style(id: string, text: string): Promise<void>;
  restart?(): Promise<void>;
  motion?(reduce: boolean): Promise<void>;
  branding?(videoId: string): Promise<unknown>;
  openUri?(uri: string): Promise<void>;
  translate?(request: {
    text: string;
    from: string;
    to: string;
  }): Promise<unknown>;
  fetchSound?(url: string): Promise<unknown>;
  fetchImage?(url: string): Promise<unknown>;
  update?(request: { op: "status" } | { op: "check" } | { op: "install"; target: "redvern" | "flackle" }): Promise<unknown>;
  quickCss?(request: {
    op: "open";
    text: string;
  } | {
    op: "write";
    text: string;
  } | {
    op: "read";
    stamp?: string;
  }): Promise<unknown>;
  sync?(request: {
    op: "load";
  } | {
    op: "clear";
  } | {
    op: "store";
    value: string;
  } | {
    op: "http";
    method: "GET" | "PUT" | "DELETE";
    id: string;
    token: string;
    body?: string;
  }): Promise<unknown>;
}
export interface SettingDefinition {
  label: string;
  default: SettingValue;
  min?: number;
  max?: number;
  options?: readonly string[];
  list?: readonly string[];
  render?(value: SettingValue, save: (next: SettingValue) => void, notify: (message: string) => void, tools: Pick<Bridge, "fetchSound">): HTMLElement;
}
export interface PluginContext {
  settings: Readonly<Record<string, SettingValue>>;
  setSetting(key: string, value: SettingValue): Promise<void>;
  resources: ResourceScope;
  log(message: string, error?: unknown): void;
  api: PluginApi;
}
export interface ResourceScope {
  add(cleanup: () => void | Promise<void>): void;
  listen(target: EventTarget, event: string, listener: EventListener): void;
  style(text: string): Promise<void>;
  reduceMotion(): Promise<void>;
  branding(videoId: string): Promise<Branding>;
  openUri(uri: string): Promise<void>;
  translate(text: string, from: string, to: string): Promise<Translation>;
  image(url: string): Promise<Blob>;
  dispose(): Promise<void>;
}
export interface Branding {
  title: string | null;
  thumbnail: number | null;
}
export interface Translation {
  sourceLanguage: string;
  text: string;
}
export interface Plugin {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  enabledByDefault?: boolean;
  /** Required plugins are always enabled and cannot be disabled. */
  required?: boolean;
  requiresRestart?: boolean;
  dependencies?: string[];
  tags?: string[];
  settings?: Record<string, SettingDefinition>;
  start(context: PluginContext): void | Promise<void>;
}
export interface Command {
  id: string;
  label: string;
  description: string;
  icon?: IconName;
  run(): void | Promise<void>;
}
export interface ContextAction {
  id: string;
  label: string;
  after?: string;
  last?: boolean;
  danger?: boolean;
  selector?: string;
  icon?: IconName;
  matches(target: HTMLElement): boolean;
  run?(target: HTMLElement): void | Promise<void>;
  submenu?(target: HTMLElement): PopupMenuItem[];
}
export interface NoticeOptions {
  avatar?: {
    url: string;
    before: string;
  };
  duration?: number;
  action?: {
    label: string;
    run(): void;
  };
}
export interface PluginApi {
  notify(message: string, level?: "info" | "error", options?: NoticeOptions): void;
  command(command: Command): void;
  contextMenu(action: ContextAction): void;
  observe(selector: string, attach: (element: HTMLElement) => void | (() => void)): void;
  onRoute(listener: (path: string) => void): void;
  patch(target: object, key: PropertyKey, wrap: (original: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown): void;
}
export interface BootstrapConfig {
  version: string;
  hostVersion: string;
  session: string;
  binding: string;
  settings: Settings;
  mobileMode?: boolean;
  runtime?: string;
}
export interface RuntimeHandle {
  ready: boolean;
  version: string;
  hostVersion: string;
  session: string;
  plugins: () => PluginStatus[];
  metrics(): {
    startupMs: number | null;
    dom: Readonly<{
      batches: number;
      queries: number;
      attachments: number;
    }> | null;
  };
  shutdown(): Promise<void>;
  resolve(id: number, error: string | null, result?: unknown): void;
  openSettings(): void;
}
export interface PluginStatus {
  id: string;
  enabled: boolean;
  active: boolean;
  pendingRestart: boolean;
  error: string | null;
}
declare global {
  interface Window {
    __REDVERN_CONFIG__?: BootstrapConfig;
    __REDVERN__?: RuntimeHandle;
    __TAURI_INTERNALS__?: unknown;
  }
}
