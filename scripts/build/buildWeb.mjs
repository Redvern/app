import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";
import { buildOrWatchAll, commonOpts, define, header, IS_WATCH, pkg, rendererOpts, VERSION } from "./common.mjs";
const embed = `["https://www.youtube-nocookie.com","https://www.youtube.com"].includes(location.origin)&&location.pathname.startsWith("/embed/")`;
const insideFlackle = `(()=>{const a=location.ancestorOrigins;return(a&&a.length?a[a.length-1]:document.referrer?new URL(document.referrer).origin:"")==="https://flackle.com"})()`;
const manifest = JSON.parse(await readFile("src/extension/manifest.json", "utf8"));
// Start the folder empty, so a rename never leaves an old script in the zip.
await rm("dist/extension", {
  recursive: true,
  force: true
});
await mkdir("dist/extension", {
  recursive: true
});
await writeFile("dist/extension/manifest.json", JSON.stringify({
  ...manifest,
  version: VERSION
}, null, 2));
await copyFile("src/assets/icon-128.png", "dist/extension/icon.png");
await writeFile("dist/extension/adblock.js", `if(${embed}&&${insideFlackle}){${await readFile("src/shared/adguard.js", "utf8")}\n}`);
await buildOrWatchAll([{
  ...rendererOpts,
  entryPoints: ["src/extension/page.ts"],
  outfile: "dist/extension/redvern.js"
}, {
  ...commonOpts,
  entryPoints: ["src/extension/content.ts"],
  outfile: "dist/extension/content.js",
  format: "iife",
  platform: "browser",
  target: "chrome120"
}, {
  ...commonOpts,
  entryPoints: ["src/extension/background.ts"],
  outfile: "dist/extension/background.js",
  format: "iife",
  platform: "browser",
  target: "chrome120"
}]);
if (!IS_WATCH) {
  const meta = ["// ==UserScript==", "// @name         Redvern", "// @description  Flackle client mod, userscript version", `// @version      ${VERSION}`, "// @license      GPL-3.0-or-later", "// @match        https://flackle.com/*", "// @run-at       document-start", "// @noframes", "// @inject-into  page", "// @sandbox      JavaScript", "// @grant        GM_getValue", "// @grant        GM_setValue", "// @grant        GM_xmlhttpRequest", "// @grant        unsafeWindow", "// @connect      translate-pa.googleapis.com", "// @connect      sponsor.ajay.app", "// @connect      www.youtube.com", "// ==/UserScript==", ""].join("\n");
  const bundle = async options => (await build({
    ...options,
    banner: {},
    write: false,
    define: {
      ...define,
      window: "unsafeWindow"
    }
  })).outputFiles[0].text;
  const [host, page] = await Promise.all([bundle({
    ...commonOpts,
    entryPoints: ["src/extension/userscript.ts"],
    format: "iife",
    platform: "browser",
    target: "chrome120",
    inject: ["src/extension/gmFetch.ts"]
  }), bundle({
    ...rendererOpts,
    entryPoints: ["src/extension/page.ts"]
  })]);
  await rm("dist/Jewckle.meta.js", { force: true });
  await rm("dist/Jewckle.user.js", { force: true });
  await writeFile("dist/Redvern.meta.js", meta);
  await writeFile("dist/Redvern.user.js", `${meta}\n${header}\n${host}${page}`);
  console.info("Wrote dist/Redvern.user.js");
}
if (!IS_WATCH && process.platform === "win32") {
  await rm("dist/extension.zip", {
    force: true
  });
  execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-c", "-f", "dist/extension.zip", "-C", "dist/extension", ...(await readdir("dist/extension"))], {
    stdio: "inherit"
  });
  console.info("Packed dist/extension.zip");
}
