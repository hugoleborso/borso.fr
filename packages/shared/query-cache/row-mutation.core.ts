// @FollowsBlueprint core-decision
export function isAboutRow(variables: unknown, row: unknown): boolean {
  if (typeof variables !== 'object' || variables === null) return variables === row;
  if (typeof row !== 'object' || row === null) return false;
  const sent = new Map<string, unknown>(Object.entries(variables));
  return Object.entries(row).every(([field, value]) => isAboutRow(sent.get(field), value));
}
