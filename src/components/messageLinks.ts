import { flackleStore } from "./flackleStores";
export function placeName(server: string, channel: string): string {
  const serverName = flackleStore<{
    servers: {
      id: string;
      name?: string;
    }[];
  }>("removeServer")?.getState().servers.find(entry => entry.id === server)?.name ?? "a server";
  const channelName = flackleStore<{
    byServer: Record<string, {
      channels: {
        id: string;
        name?: string;
      }[];
    } | undefined>;
  }>("applyChannelCreated")?.getState().byServer[server]?.channels.find(entry => entry.id === channel)?.name;
  return channelName ? `${serverName} #${channelName}` : serverName;
}
export async function jumpToMessage(key: string, server: string, channel: string, id: string): Promise<boolean> {
  const found = await flackleStore<{
    fetchMessageTarget(key: string, id: string): Promise<boolean | null>;
  }>("pendingDeletes")?.getState().fetchMessageTarget(key, id);
  if (found === null) return true;
  if (!found) return false;
  flackleStore<{
    requestJump(scope: string, id: string): void;
  }>("requestJump")?.getState().requestJump(`channel/${server}/${channel}`, id);
  (window as {
    next?: {
      router?: {
        push(path: string, options?: object): void;
      };
    };
  }).next?.router?.push(`/app/channels/${server}/${channel}#message-${id}`, {
    scroll: false
  });
  return true;
}
