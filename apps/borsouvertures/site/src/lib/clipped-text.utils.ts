// @FollowsBlueprint utils-pure-module
export function isHigherThanItsBox(
  text: Readonly<Pick<HTMLElement, 'scrollHeight' | 'clientHeight'>>,
): boolean {
  return text.scrollHeight > text.clientHeight;
}
