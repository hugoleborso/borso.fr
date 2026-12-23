export const NICKNAME_VISIBLE_LETTERS = 10;
const ELLIPSIS = '…';

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// @FollowsBlueprint utils-pure-module
export function shortenNickname(nickname: string): string {
  const letters = Array.from(graphemes.segment(nickname), (part) => part.segment);
  return letters.length <= NICKNAME_VISIBLE_LETTERS
    ? nickname
    : `${letters.slice(0, NICKNAME_VISIBLE_LETTERS).join('')}${ELLIPSIS}`;
}
