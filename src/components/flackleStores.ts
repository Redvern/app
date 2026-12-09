export interface FlackleStore<S> {
  getState(): S;
  setState(partial: Partial<S>): void;
  subscribe(listener: (state: S, previous: S) => void): () => void;
}
type Require = ((id: string) => Record<string, unknown>) & {
  m: Record<string, unknown>;
};
const cache = new WeakMap<Require, Map<string, unknown>>();
const runtimes = new WeakMap<object, Require>();
export function flackleExport<T>(needle: string, accept: (value: unknown, name: string) => boolean): T | undefined {
  const chunks = Reflect.get(window, Object.keys(window).find(name => name.startsWith("webpackChunk")) ?? "") as {
    push?(chunk: unknown): void;
  } | undefined;
  if (!chunks) return undefined;
  let require = runtimes.get(chunks);
  if (!require) {
    chunks.push?.([[Symbol("jewckle")], {}, (found: Require) => {
      require = found;
    }]);
    if (!require) return undefined;
    runtimes.set(chunks, require);
  }
  const known = cache.get(require) ?? new Map<string, unknown>();
  cache.set(require, known);
  if (known.has(needle)) return known.get(needle) as T;
  for (const id of Object.keys(require.m)) {
    if (!String(require.m[id]).includes(needle)) continue;
    const found = Object.entries(require(id)).find(([name, value]) => accept(value, name));
    if (found) {
      known.set(needle, found[1]);
      return found[1] as T;
    }
  }
  return undefined;
}
export function flackleStore<S>(key: string): FlackleStore<S> | undefined {
  return flackleExport<FlackleStore<S>>(`${key}:`, value => {
    const store = value as Partial<FlackleStore<Record<string, unknown>>> | undefined;
    return typeof store?.getState === "function" && typeof store.getState()?.[key] !== "undefined";
  });
}
export interface FlackleUser {
  id: string;
  username?: string;
  display_name?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
}
export function flackleAuth<U = FlackleUser>(): FlackleStore<{
  user?: U | null;
}> | undefined {
  return flackleExport("useAuthStore:()=>", value => typeof (value as {
    getState?: unknown;
  } | undefined)?.getState === "function" && "user" in (value as FlackleStore<object>).getState());
}
export function flackleMe(): FlackleUser | null | undefined {
  return flackleAuth()?.getState().user;
}
export function flackleUser(id: string): FlackleUser | undefined {
  const members = flackleStore<{
    byServer: Record<string, {
      membersById?: Record<string, {
        user?: FlackleUser;
      }>;
    } | undefined>;
  }>("fetchMentionedMembers")?.getState().byServer ?? {};
  const conversations = flackleStore<{
    conversations: {
      members?: {
        user?: FlackleUser;
      }[];
    }[];
  }>("setActiveConversation")?.getState().conversations ?? [];
  const social = flackleStore<{
    friends: FlackleUser[];
    blockedUsers: FlackleUser[];
  }>("removeFriendBySnowflake")?.getState();
  const me = flackleMe();
  return (me?.id === id ? me : undefined) ?? Object.values(members).map(server => server?.membersById?.[id]?.user).find(Boolean) ?? conversations.flatMap(conversation => conversation.members ?? []).find(member => member.user?.id === id)?.user ?? [...(social?.friends ?? []), ...(social?.blockedUsers ?? [])].find(user => user.id === id);
}
