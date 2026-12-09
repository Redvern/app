import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { buildOrWatchAll, gitHash, IS_WATCH, rendererOpts, VERSION } from "./common.mjs";
await buildOrWatchAll([{
  ...rendererOpts,
  entryPoints: ["src/index.ts"],
  outfile: "dist/renderer.js"
}]);
if (IS_WATCH) console.info("Watching sources. Run pnpm inject and relaunch Flackle to load rebuilt bundles.");else {
  const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
  for (const name of ["jewckle.mjs", "launch.vbs", "focus.ps1"]) {
    const from = `launcher/${name}`;
    if (!existsSync(from)) throw new Error(`Missing ${from}.`);
    await copyFile(from, `dist/${name}`);
  }
  const runtime = `native-${sha256(await readFile("dist/jewckle.mjs")).slice(0, 12)}`;
  await writeFile("dist/jewckle.json", JSON.stringify({
    version: VERSION,
    runtime,
    ...(gitHash ? {
      commit: gitHash
    } : {})
  }));
  console.info(`Built Jewckle ${VERSION} (${gitHash || "no commit"}), launcher ${runtime}`);
}
