import { bootstrap } from "./bootstrap";
const config = window.__REDVERN_CONFIG__;
if (config && location.origin === "https://flackle.com" && window.__TAURI_INTERNALS__ && window.top === window) bootstrap(config, request => {
  const binding: unknown = Reflect.get(window, config.binding);
  if (typeof binding !== "function") throw new Error("Redvern native bridge is unavailable");
  binding(JSON.stringify(request));
}, call => ({
  save: settings => call("save", settings),
  style: (id, text) => call("style", {
    id,
    text
  }),
  restart: () => call("restart", null),
  motion: reduce => call("motion", reduce),
  branding: videoId => call<unknown>("branding", videoId),
  openUri: uri => call("uri", uri),
  translate: request => call<unknown>("translate", request),
  fetchSound: url => call<unknown>("sound", url, 30000),
  fetchImage: url => call<unknown>("image", url, 60000),
  sync: request => call<unknown>("sync", request, 30000),
  quickCss: request => call<unknown>("quickcss", request, 10000),
  update: request => call<unknown>("update", request, 300000)
}));
