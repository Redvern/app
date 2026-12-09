import { serve } from "./host";
serve(async (method, payload) => {
  const response = await chrome.runtime.sendMessage({
    method,
    payload
  });
  if (!Array.isArray(response)) throw new Error("Jewckle's background script did not answer");
  if (typeof response[0] === "string") throw new Error(response[0]);
  return response[1];
}, chrome.runtime.getManifest().version);
