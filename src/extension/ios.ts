import type { BootstrapConfig, Bridge } from "../api/types";
import { bootstrap } from "../bootstrap";
import { isAppUri } from "../core/appUri";
import { fetchBranding } from "../shared/dearrow";
import { translateText } from "../shared/translate";
import { version } from "../shared/version";
import { defaults, validateSettings } from "../settings/schema";

// The iOS shell keeps its own phone layout in MobileMode.js and loads this
// bundle for the mods. Settings live in WebKit local storage for flackle.com,
// so plugins, themes and QuickCSS survive an app restart.
const KEY = "redvern.settings";

function stored(): unknown {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function initial() {
  try {
    return validateSettings(stored() ?? defaults());
  } catch {
    return defaults();
  }
}

const sheets = new Map<string, CSSStyleSheet>();
async function style(id: string, text: string): Promise<void> {
  let sheet = sheets.get(id);
  if (!sheet) {
    if (sheets.size >= 256) throw new Error("Too many stylesheets");
    sheet = new CSSStyleSheet();
    sheets.set(id, sheet);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  sheet.replaceSync(text);
}

if (location.origin === "https://flackle.com" && window.top === window) {
  const config: BootstrapConfig = {
    version,
    hostVersion: "Web",
    session: crypto.randomUUID(),
    binding: "",
    settings: initial(),
    mobileMode: false,
    runtime: "iOS WebView"
  };
  const bridge: Bridge = {
    save: async settings => {
      localStorage.setItem(KEY, JSON.stringify(validateSettings(settings)));
    },
    style,
    restart: async () => location.reload(),
    branding: videoId => fetchBranding(videoId),
    translate: request => translateText(request),
    openUri: async uri => {
      if (!isAppUri(uri)) throw new Error("Unsupported app link");
      location.assign(uri);
    }
  };
  bootstrap(config, () => {}, () => bridge);
}
