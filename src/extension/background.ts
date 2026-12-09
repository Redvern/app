import type { Settings } from "../api/types";
import { adblockEnabled } from "../shared/youtubeAdblock";
import { isRecord } from "../settings/schema";
import { createHandler } from "./handler";
const adblock = {
  id: "youtube-adblock",
  js: ["adblock.js"],
  matches: ["https://www.youtube-nocookie.com/embed/*", "https://www.youtube.com/embed/*"],
  allFrames: true,
  runAt: "document_start",
  world: "MAIN"
} as const;
async function syncAdblock(settings: Settings): Promise<void> {
  const registered = (await chrome.scripting.getRegisteredContentScripts({
    ids: [adblock.id]
  })).length > 0;
  if (adblockEnabled(settings) && !registered) await chrome.scripting.registerContentScripts([{
    ...adblock,
    js: [...adblock.js],
    matches: [...adblock.matches]
  }]);
  if (!adblockEnabled(settings) && registered) await chrome.scripting.unregisterContentScripts({
    ids: [adblock.id]
  });
}
const handle = createHandler(async () => (await chrome.storage.local.get("settings")).settings, settings => chrome.storage.local.set({
  settings
}), syncAdblock);
const flackle = (sender: ExtensionSender): boolean => {
  try {
    return sender.id === chrome.runtime.id && sender.frameId === 0 && new URL(sender.url ?? "").origin === "https://flackle.com";
  } catch {
    return false;
  }
};
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!flackle(sender) || !isRecord(message)) return;
  handle(message.method, message.payload).then(result => reply([null, result ?? null]), (error: unknown) => reply([error instanceof Error ? error.message : String(error), null]));
  return true;
});
