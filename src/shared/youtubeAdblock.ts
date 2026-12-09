import type { Settings } from "../api/types";
export const adblockEnabled = (settings: Settings | undefined): boolean => settings?.plugins["youtube-adblock"]?.enabled === true;
