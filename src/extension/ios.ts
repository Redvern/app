import type { BootstrapConfig, Bridge } from "../api/types";
import { bootstrap } from "../bootstrap";
import { isAppUri } from "../core/appUri";
import { REDVERN_THEME_ID } from "../core/themes";
import { fetchBranding } from "../shared/dearrow";
import { translateText } from "../shared/translate";
import { version } from "../shared/version";
import { defaults, validateSettings } from "../settings/schema";

// The mobile shells keep their own phone layout in MobileMode.js and load this
// bundle for the mods. Settings live in the web view's local storage for
// flackle.com, so plugins, themes and QuickCSS survive an app restart.
const KEY = "redvern.settings";
const THEME_FLAG = "redvern.theme.v2";
const android = (window as Window & { __REDVERN_ANDROID__?: boolean }).__REDVERN_ANDROID__ === true;

function stored(): unknown {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// 1.0.14 turned the Redvern theme on by default. Turn that copy off once so
// the app opens with Flackle's own look. The preset stays in Themes.
function settleTheme(value: ReturnType<typeof defaults>): void {
  try {
    if (localStorage.getItem(THEME_FLAG)) return;
    const theme = value.themes.find(entry => entry.id === REDVERN_THEME_ID);
    if (theme?.enabled) {
      theme.enabled = false;
      localStorage.setItem(KEY, JSON.stringify(value));
    }
    localStorage.setItem(THEME_FLAG, "1");
  } catch {}
}

function initial() {
  let value: ReturnType<typeof defaults>;
  try {
    value = validateSettings(stored() ?? defaults());
  } catch {
    value = defaults();
  }
  settleTheme(value);
  return value;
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
    runtime: android ? "Android WebView" : "iOS WebView"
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
