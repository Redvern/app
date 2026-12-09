type Wrap = (original: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown;
interface Chain {
  descriptor: PropertyDescriptor;
  original: (...args: unknown[]) => unknown;
  wraps: Wrap[];
  current: unknown;
}
export class Patcher {
  private readonly targets = new Map<object, Map<PropertyKey, Chain>>();
  patch(target: object, key: PropertyKey, wrap: Wrap): () => void {
    const keys = this.targets.get(target) ?? new Map<PropertyKey, Chain>();
    let chain = keys.get(key);
    if (chain && Reflect.get(target, key) !== chain.current) throw new Error("Patch changed externally; refusing to overwrite it");
    if (!chain) {
      const descriptor = Object.getOwnPropertyDescriptor(target, key);
      const original: unknown = Reflect.get(target, key);
      if (!descriptor || !("value" in descriptor) || descriptor.configurable === false || typeof original !== "function") throw new Error("Patch target must be an owned configurable function");
      chain = {
        descriptor,
        original: original as (...args: unknown[]) => unknown,
        wraps: [],
        current: original
      };
    }
    const active = chain;
    this.build(target, key, active, [...active.wraps, wrap]);
    keys.set(key, active);
    this.targets.set(target, keys);
    return () => {
      if (!active.wraps.includes(wrap)) return;
      if (Reflect.get(target, key) !== active.current) throw new Error("Patch changed externally; refusing to overwrite it");
      const rest = active.wraps.filter(entry => entry !== wrap);
      if (rest.length) {
        this.build(target, key, active, rest);
        return;
      }
      Object.defineProperty(target, key, active.descriptor);
      keys.delete(key);
      if (!keys.size) this.targets.delete(target);
    };
  }
  private build(target: object, key: PropertyKey, chain: Chain, wraps: Wrap[]): void {
    let replacement: (...args: unknown[]) => unknown = function (this: unknown, ...args) {
      return Reflect.apply(chain.original, this ?? target, args) as unknown;
    };
    for (const wrap of wraps) {
      const next: unknown = wrap(replacement);
      if (typeof next !== "function") throw new Error("Patch wrapper must return a function");
      replacement = next as (...args: unknown[]) => unknown;
    }
    Object.defineProperty(target, key, {
      ...chain.descriptor,
      value: replacement
    });
    chain.wraps = wraps;
    chain.current = replacement;
  }
}
