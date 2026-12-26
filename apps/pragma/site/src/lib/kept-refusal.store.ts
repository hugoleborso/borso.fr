const quietKeys = new Set<string>();

// @FollowsBlueprint external-store-module
export function keepRefusalQuiet(key: string): void {
  quietKeys.add(key);
}

export function letRefusalBeTold(key: string): void {
  quietKeys.delete(key);
}

export function isRefusalQuiet(key: string): boolean {
  return quietKeys.has(key);
}
