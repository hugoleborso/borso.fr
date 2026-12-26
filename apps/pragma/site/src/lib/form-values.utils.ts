// @FollowsBlueprint utils-pure-module
export function listChangedFields<Values extends object>(
  current: Values,
  next: Values,
): Extract<keyof Values, string>[] {
  const changed: Extract<keyof Values, string>[] = [];
  for (const field in next) {
    if (!Object.is(current[field], next[field])) changed.push(field);
  }
  return changed;
}
