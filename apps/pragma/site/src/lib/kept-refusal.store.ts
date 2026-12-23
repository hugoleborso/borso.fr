const keyByAnswer = new WeakMap<Response, string>();
const quietKeys = new Set<string>();

// @FollowsBlueprint external-store-module
export function noteKeptRefusal(answer: Response, key: string): void {
  keyByAnswer.set(answer, key);
  quietKeys.add(key);
}

export function readKeptRefusalKey(answer: Response): string | null {
  return keyByAnswer.get(answer) ?? null;
}

export function keepRefusalQuiet(key: string): void {
  quietKeys.add(key);
}

export function letRefusalBeTold(key: string): void {
  quietKeys.delete(key);
}

export function isRefusalQuiet(key: string): boolean {
  return quietKeys.has(key);
}
