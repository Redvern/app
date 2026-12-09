import { fiberProps } from "./reactFiber";
export interface FlackleRole {
  id: string;
  name: string;
  color: string | null;
  iconUrl: string | null;
  hasIcon: boolean;
}
function roleOf(value: unknown): FlackleRole | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const role = value as Record<string, unknown>;
  if (typeof role.id !== "string" || typeof role.name !== "string") return undefined;
  return {
    id: role.id,
    name: role.name,
    color: typeof role.color === "string" && role.color ? role.color : null,
    iconUrl: typeof role.icon_url === "string" && /^https:\/\//.test(role.icon_url) ? role.icon_url : null,
    hasIcon: Boolean(role.icon_url || role.icon_emoji)
  };
}
export function roleFromElement(target: Element): FlackleRole | undefined {
  for (let node: Element | null = target, depth = 0; node && depth < 3; node = node.parentElement, depth++) {
    for (const props of fiberProps(node, 3)) {
      const {
        role,
        children
      } = props as {
        role?: unknown;
        children?: unknown;
      };
      const first: unknown = Array.isArray(children) ? children[0] : undefined;
      const found = roleOf(role) ?? (typeof first === "object" && first !== null ? roleOf((first as {
        props?: {
          role?: unknown;
        };
      }).props?.role) : undefined);
      if (found) return found;
    }
  }
  return undefined;
}
export interface ServerRole {
  id: string;
  color?: string | null;
  position: number;
  is_everyone?: boolean;
}
export function roleColor(roles: readonly ServerRole[], roleIds: readonly string[]): string | undefined {
  return roles.filter(role => role.color && !role.is_everyone && roleIds.includes(role.id)).sort((a, b) => b.position - a.position)[0]?.color ?? undefined;
}
export function copyText(text: string, notify: (message: string, level?: "info" | "error") => void, copied?: string): void {
  Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => {
    if (copied) notify(copied);
  }).catch(error => notify(`Couldn't copy: ${error instanceof Error ? error.message : String(error)}`, "error"));
}
