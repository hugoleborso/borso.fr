import { buildYoutubeWatchUrl } from '@domain/inspiration.core';

const LEADING_FIELDS = ['title', 'name', 'firstName', 'label', 'artist'];
const IDENTIFIER_NAME = /^id$|Ids?$|s3Key$|^isrcs$/iu;
const VIDEO_FIELD = 'youtubeVideoId';

const UNTYPED_FIELDS_BY_REASON = {
  'a closed choice': [
    'status',
    'family',
    'icon',
    'kind',
    'origin',
    'provider',
    'color',
    'concertMood',
    'availableSupport',
    'stageObject',
    'category',
    'prizeIcon',
  ],
  'identifiers of members and instruments': ['defaultLineup', 'lineupOverride'],
  'a date picked in a calendar': ['date', 'dueDate'],
  'a moment the phone notes': ['createdAt', 'updatedAt'],
  'a secret': ['password', 'newPassword', 'token', 'address'],
} as const;

const UNTYPED_FIELDS: ReadonlySet<string> = new Set(Object.values(UNTYPED_FIELDS_BY_REASON).flat());

function isTypedField(name: string): boolean {
  return !UNTYPED_FIELDS.has(name) && !IDENTIFIER_NAME.test(name);
}

function rankField(name: string): number {
  const rank = LEADING_FIELDS.indexOf(name);
  return rank === -1 ? LEADING_FIELDS.length : rank;
}

function listFieldTexts([name, value]: [string, unknown]): readonly string[] {
  if (name === VIDEO_FIELD && typeof value === 'string') return [buildYoutubeWatchUrl(value, 0)];
  return isTypedField(name) ? listTypedTexts(value) : [];
}

// @FollowsBlueprint core-parse-untrusted
export function listTypedTexts(value: unknown): readonly string[] {
  if (typeof value === 'string') return value.trim() === '' ? [] : [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value)
    .toSorted(([left], [right]) => rankField(left) - rankField(right))
    .flatMap(listFieldTexts);
}

export const TYPED_NUMBERS = [
  'capacity',
  'capo',
  'targetSongCount',
  'friendsCountPerMember',
  'startSeconds',
  'endSeconds',
  'score',
] as const;

export interface TypedNumbers {
  readonly name: (typeof TYPED_NUMBERS)[number];
  readonly values: readonly number[];
}

function listNumbers(field: unknown): readonly number[] {
  if (typeof field === 'number') return [field];
  const isByMember = typeof field === 'object' && field !== null;
  return isByMember ? Object.values(field).filter((value) => typeof value === 'number') : [];
}

// @FollowsBlueprint core-parse-untrusted
export function listTypedNumbers(body: object): readonly TypedNumbers[] {
  return TYPED_NUMBERS.flatMap((name) => {
    const field: unknown = Reflect.get(body, name);
    const values = listNumbers(field);
    return values.length === 0 ? [] : [{ name, values }];
  });
}

export function selectNamingFields(body: object): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(body)
      .filter(([name, value]) => typeof value === 'string' && !isTypedField(name))
      .toSorted(([left], [right]) => left.localeCompare(right)),
  );
}
