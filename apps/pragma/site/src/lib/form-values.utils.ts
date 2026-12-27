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

// @FollowsBlueprint utils-pure-module
export function pickFields(values: object, fields: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([field]) => field in fields));
}

// @FollowsBlueprint utils-pure-module
export function selectTypedFields<Values extends object>(
  values: Values,
  opened: object,
): Partial<Values> {
  const typed: Partial<Values> = {};
  for (const field in values) {
    const isAsOpened = JSON.stringify(values[field]) === JSON.stringify(Reflect.get(opened, field));
    if (!isAsOpened) typed[field] = values[field];
  }
  return typed;
}

// @FollowsBlueprint utils-pure-module
export function replaceOpened<Opened>(
  current: Opened | null,
  opened: Opened | null,
  next: Opened | null,
): Opened | null {
  return current === opened ? next : current;
}
