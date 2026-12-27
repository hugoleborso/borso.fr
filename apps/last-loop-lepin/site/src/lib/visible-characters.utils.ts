const shared: { segmenter?: Intl.Segmenter } = {};

// @FollowsBlueprint utils-pure-module
export function listVisibleCharacters(text: string): readonly string[] {
  if (!('Segmenter' in Intl)) return Array.from(text);
  shared.segmenter ??= new Intl.Segmenter();
  return Array.from(shared.segmenter.segment(text), ({ segment }) => segment);
}

export function cutBetweenCharacters(text: string, maximumLength: number): string {
  let kept = '';
  for (const character of listVisibleCharacters(text)) {
    if (kept.length + character.length > maximumLength) break;
    kept += character;
  }
  return kept;
}
