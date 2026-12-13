import { mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";
import { define, header, rendererOpts, VERSION } from "./common.mjs";

// The iOS and Android apps load this file as one resource. MobileMode.js stays
// the phone layout, so the bundle skips the mod's own mobile mode.
await rm("dist/RedvernMods.js", { force: true });
await mkdir("dist", { recursive: true });
await build({
  ...rendererOpts,
  entryPoints: ["src/extension/ios.ts"],
  outfile: "dist/RedvernMods.js",
  define,
  banner: { js: `/* Redvern mods for the mobile shells ${VERSION} */\n${header}` }
});
console.info(`Wrote dist/RedvernMods.js (${VERSION})`);
