import type { ResourceScope } from "../api/types";
import { flackleStore } from "./flackleStores";
type Send = (...args: unknown[]) => void;
interface Socket {
  sendMessage: Send;
  sendGuildChannelMessage: Send;
}
interface Messages {
  cache: Record<string, {
    messages: {
      nonce?: unknown;
      content?: string;
    }[];
  } | undefined>;
}
type Transform = (text: string) => string;
const transforms = new Set<Transform>();
export const outsideCode = (text: string, transform: Transform): string => text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]+`)/).map((part, index) => index % 2 ? part : transform(part)).join("");
let unpatch: (() => void) | undefined;
function patch(): () => void {
  const socket = flackleStore<Socket>("sendGuildChannelMessage");
  const messages = flackleStore<Messages>("addOptimisticMessage");
  if (!socket || !messages) throw new Error("Flackle's connection or message store was not found");
  const rewrite = (nonce: unknown, content: string): void => {
    if (typeof nonce !== "string" || !nonce) return;
    const cache = messages.getState().cache;
    for (const [key, entry] of Object.entries(cache)) if (entry?.messages.some(message => message.nonce === nonce)) messages.setState({
      cache: {
        ...cache,
        [key]: {
          ...entry,
          messages: entry.messages.map(message => message.nonce === nonce ? {
            ...message,
            content
          } : message)
        }
      }
    });
  };
  const original = socket.getState();
  const wrap = (forward: Send, index: number): Send => (...args) => {
    const content = args[index];
    if (typeof content === "string" && content) {
      let next = content;
      for (const transform of transforms) {
        try {
          next = outsideCode(next, transform);
        } catch (error) {
          console.error("[Jewckle] Outgoing rewrite failed", error);
        }
      }
      if (next !== content) {
        args = [...args];
        args[index] = next;
        rewrite(args[index + 1], next);
      }
    }
    forward(...args);
  };
  const patched: Socket = {
    sendMessage: wrap(original.sendMessage, 1),
    sendGuildChannelMessage: wrap(original.sendGuildChannelMessage, 2)
  };
  socket.setState(patched);
  return () => {
    const now = socket.getState();
    if (now.sendMessage === patched.sendMessage && now.sendGuildChannelMessage === patched.sendGuildChannelMessage) socket.setState({
      sendMessage: original.sendMessage,
      sendGuildChannelMessage: original.sendGuildChannelMessage
    });
  };
}
export function rewriteOutgoing(resources: ResourceScope, transform: Transform): void {
  unpatch ??= patch();
  transforms.add(transform);
  resources.add(() => {
    transforms.delete(transform);
    if (!transforms.size) {
      unpatch?.();
      unpatch = undefined;
    }
  });
}
