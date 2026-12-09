import { version } from "../shared/version";
import { createHandler } from "./handler";
import { serve } from "./host";
export const handle = createHandler(async () => GM_getValue("settings"), async settings => GM_setValue("settings", settings));
if (location.origin === "https://flackle.com" && window.top === window) serve(handle, version);
