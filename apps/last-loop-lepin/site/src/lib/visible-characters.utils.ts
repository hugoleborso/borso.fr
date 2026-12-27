const CHARACTER_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// @FollowsBlueprint utils-pure-module
export function listVisibleCharacters(text: string): readonly string[] {
  return Array.from(CHARACTER_SEGMENTER.segment(text), ({ segment }) => segment);
}

export function cutBetweenCharacters(text: string, maximumLength: number): string {
  let kept = '';
  for (const character of listVisibleCharacters(text)) {
    if (kept.length + character.length > maximumLength) break;
    kept += character;
  }
  return kept;
}
