import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { buildOrWatchAll, gitHash, IS_WATCH, rendererOpts, VERSION } from "./common.mjs";
await buildOrWatchAll([{
  ...rendererOpts,
  entryPoints: ["src/index.ts"],
  outfile: "dist/renderer.js"
}]);
if (IS_WATCH) console.info("Watching sources. Run pnpm inject and relaunch Flackle to load rebuilt bundles.");else {
  const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
  const launcher = process.env.FM_LAUNCHER ?? (existsSync("../Vackle Installer/bin/Release/net472/Vackle.exe") ? "../Vackle Installer/bin/Release/net472/Vackle.exe" : "dist/Vackle.exe");
  if (!existsSync(launcher)) throw new Error(`No Vackle.exe launcher found. Set FM_LAUNCHER to the installer exe, or put it at ../Vackle Installer/bin/Release/net472/Vackle.exe.`);
  if (resolve(launcher) !== resolve("dist/Vackle.exe")) await copyFile(launcher, "dist/Vackle.exe");
  await writeFile("dist/injector.cjs", "throw new Error(\"Start Flackle with the Jewckle shortcut.\");\n");
  const smoke = spawnSync("dist/Vackle.exe", ["build-smoke-test"], {
    encoding: "utf8",
    timeout: 30000
  });
  if (!/Unknown command: build-smoke-test/.test(smoke.stderr)) throw new Error(`Vackle.exe failed its smoke test: ${smoke.stderr || smoke.error}`);
  const runtime = `native-${sha256(await readFile("dist/Vackle.exe")).slice(0, 12)}`;
  await writeFile("dist/vackle-local.json", JSON.stringify({
    version: VERSION,
    runtime,
    ...(gitHash ? {
      commit: gitHash
    } : {})
  }));
  console.info(`Built Jewckle ${VERSION} (${gitHash || "no commit"}), launcher ${runtime}`);
}
