interface Fiber {
  memoizedProps?: unknown;
  return: Fiber | null;
}
export function* fiberProps(node: Element, depth: number): Generator<Record<string, unknown>> {
  const key = Object.keys(node).find(name => name.startsWith("__reactFiber$"));
  let fiber = key ? (node as unknown as Record<string, Fiber | undefined>)[key] : undefined;
  for (let level = 0; fiber && level < depth; fiber = fiber.return ?? undefined, level++) if (typeof fiber.memoizedProps === "object" && fiber.memoizedProps !== null) yield fiber.memoizedProps as Record<string, unknown>;
}
export function holdComplete(button: Element): (() => void) | undefined {
  for (const props of fiberProps(button, 3)) if (props.isHoldToConfirm === true && typeof props.onHoldComplete === "function") return props.onHoldComplete as () => void;
  return undefined;
}
