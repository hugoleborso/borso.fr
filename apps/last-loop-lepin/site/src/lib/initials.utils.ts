import { listVisibleCharacters } from './visible-characters.utils';

const EMOJI_PATTERN =
  /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji}\p{Variation_Selector}?\p{Enclosing_Mark}/u;
const HASH_INITIAL = 5381;
const HASH_MULTIPLIER = 33;
const OKLCH_LIGHTNESS = 0.72;
const OKLCH_CHROMA = 0.14;
const HUE_DEGREES_FULL_CIRCLE = 360;
const INITIALS_MAX_LENGTH = 2;
const WORD_PATTERN = /\S+/g;
const NO_NAME_INITIALS = '??';

export interface InitialsAvatar {
  readonly initials: string;
  readonly backgroundColor: string;
}

function djb2Hash(input: string): number {
  let accumulator = HASH_INITIAL;
  for (let index = 0; index < input.length; index += 1) {
    accumulator = ((accumulator * HASH_MULTIPLIER) ^ input.charCodeAt(index)) | 0;
  }
  return accumulator;
}

function pickInitials(displayName: string): string {
  const words = Array.from(displayName.matchAll(WORD_PATTERN), ([word]) =>
    listVisibleCharacters(word),
  );
  const [firstWord, ...laterWords] = words;
  if (firstWord === undefined) return NO_NAME_INITIALS;
  const lastWord = laterWords.at(-1);
  const characters = lastWord === undefined ? firstWord : [...firstWord.slice(0, 1), ...lastWord];
  const initials = characters.slice(0, INITIALS_MAX_LENGTH);
  const isWiderThanTheMark = initials.every((character) => EMOJI_PATTERN.test(character));
  const shown = isWiderThanTheMark ? initials.slice(0, 1) : initials;
  return shown.join('').toUpperCase();
}

// @FollowsBlueprint utils-pure-module
export function initialsAvatar(displayName: string): InitialsAvatar {
  const hash = djb2Hash(displayName);
  const hueDegrees =
    ((hash % HUE_DEGREES_FULL_CIRCLE) + HUE_DEGREES_FULL_CIRCLE) % HUE_DEGREES_FULL_CIRCLE;
  return {
    initials: pickInitials(displayName),
    backgroundColor: `oklch(${OKLCH_LIGHTNESS} ${OKLCH_CHROMA} ${hueDegrees})`,
  };
}
