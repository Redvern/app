import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlugin } from "./pluginsManifest.mjs";
test("reads the metadata lines", () => {
  const source = `
const x = { id: "pinned", name: "Pinned", collapsed: false };
export default {
    id: "clear-urls", name: "Clear URLs", description: "Removes \\"junk\\" like ?si= from links.",
    version: "1.0.0", author: "Xrm0s and contributors", tags: ["Chat", "Privacy"], enabledByDefault: false,
    start() {}
};`;
  assert.deepEqual(parsePlugin(source), {
    id: "clear-urls",
    name: "Clear URLs",
    description: 'Removes "junk" like ?si= from links.',
    version: "1.0.0",
    author: "Xrm0s and contributors",
    tags: ["Chat", "Privacy"]
  });
  assert.equal(parsePlugin("const a = 1;"), null);
});
test("reads plugin metadata spread across separate lines", () => {
  const source = `export default {
  id: "older-plugin",
  name: "Older Plugin",
  description: "Still included in the plugin directory.",
  version: "2.0.0",
  author: "Redvern",
  tags: ["Utility"],
  start() {}
};`;
  assert.deepEqual(parsePlugin(source), {
    id: "older-plugin",
    name: "Older Plugin",
    description: "Still included in the plugin directory.",
    version: "2.0.0",
    author: "Redvern",
    tags: ["Utility"]
  });
});
test("reads metadata after a long license header and async start", () => {
  const source = `${"/* Vackle license header */\n".repeat(22)}export default {
    id: "view-icons", name: "View Icons", description: "Opens profile and server images.",
    version: "1.0.0", author: "Xrm0s and contributors", tags: ["Profiles"],
    async start() {}
};`;
  assert.equal(parsePlugin(source)?.id, "view-icons");
});
