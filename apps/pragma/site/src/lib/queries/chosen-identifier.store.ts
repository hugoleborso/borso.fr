const identifierByVariables = new WeakMap<object, string>();

// @FollowsBlueprint external-store-module
export function readChosenId(variables: object): string {
  const known = identifierByVariables.get(variables);
  if (known !== undefined) return known;
  const chosen = crypto.randomUUID();
  identifierByVariables.set(variables, chosen);
  return chosen;
}

export function withChosenId<Variables extends object>(
  variables: Variables,
): Variables & { readonly id: string } {
  return { ...variables, id: readChosenId(variables) };
}

export function pickChosenId(variables: object): { readonly id: string } {
  return { id: readChosenId(variables) };
}
