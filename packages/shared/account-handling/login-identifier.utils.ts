// @FollowsBlueprint utils-pure-module
export function buildLoginIdentifier(name: string, id: string): string {
  return `${name}-${id}`;
}
