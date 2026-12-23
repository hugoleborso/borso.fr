type LayoutKey = 'scrollWidth' | 'clientWidth' | 'scrollHeight' | 'clientHeight';

// @FollowsBlueprint test-jsdom-gap-stub
export function stubLayout(sizes: Readonly<Partial<Record<LayoutKey, number>>>): () => void {
  const stubbed = Object.keys(sizes);
  for (const [key, size] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => size });
  }
  return () => {
    for (const key of stubbed) Reflect.deleteProperty(HTMLElement.prototype, key);
  };
}
