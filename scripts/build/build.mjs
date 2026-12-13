import { createHash } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildOrWatchAll, gitHash, IS_WATCH, rendererOpts, VERSION } from "./common.mjs";
await buildOrWatchAll([{
  ...rendererOpts,
  entryPoints: ["src/index.ts"],
  outfile: "dist/renderer.js"
}]);
if (IS_WATCH) console.info("Watching sources. Run pnpm inject and relaunch Flackle to load rebuilt bundles.");else {
  for (const name of ["jewckle.mjs", "jewckle.ico", "jewckle.json"]) rmSync(`dist/${name}`, { force: true });
  const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
  const from = ["launcher/redvern.mjs", "launcher/launch.vbs", "launcher/watch.vbs", "launcher/focus.ps1", "launcher/redvern.ico", "scripts/accounts.mjs", "scripts/secrets.mjs", "scripts/dpapi.ps1"];
  for (const name of from) {
    if (!existsSync(name)) throw new Error(`Missing ${name}.`);
    await copyFile(name, `dist/${name.split("/").pop()}`);
  }
  rmSync("dist/seticon.exe", { force: true });
  const runtime = `native-${sha256(await readFile("dist/redvern.mjs")).slice(0, 12)}`;
  await writeFile("dist/redvern.json", JSON.stringify({
    version: VERSION,
    runtime,
    ...(gitHash ? {
      commit: gitHash
    } : {})
  }));
  console.info(`Built Redvern ${VERSION} (${gitHash || "no commit"}), launcher ${runtime}`);
}
