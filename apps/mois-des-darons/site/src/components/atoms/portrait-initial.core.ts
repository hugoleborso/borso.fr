// @FollowsBlueprint core-projection
export function selectPortraitInitial(pseudo: string): string {
  const [firstLetter = ''] = /[\p{L}\d]/u.exec(pseudo) ?? [];
  return firstLetter.toLocaleUpperCase('fr');
}
