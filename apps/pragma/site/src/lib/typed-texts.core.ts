import { buildYoutubeWatchUrl } from '@domain/inspiration.core';

const LEADING_FIELDS = ['title', 'name', 'firstName', 'label', 'artist'];
const VIDEO_FIELD = 'youtubeVideoId';

const TYPED_FIELDS_BY_KIND = {
  'what names a thing': [...LEADING_FIELDS, 'album', 'model', 'prizeLabel', 'contactName'],
  'a place': ['venue', 'city', 'placement'],
  'a key': ['keyOverride', 'tonalityStart', 'tonalityEnd'],
  'a note': ['text', 'body', 'note', 'notes', 'comment', 'message', 'details'],
  'a note on a song': ['structureNotes', 'gimmickNotes'],
  'a way to reach someone': ['email', 'phone', 'contactEmail', 'contactPhone', 'url'],
  'a list that holds typed texts': ['charts', 'links', 'tags'],
} as const;

const TYPED_FIELDS: ReadonlySet<string> = new Set(Object.values(TYPED_FIELDS_BY_KIND).flat());

function rankField(name: string): number {
  const rank = LEADING_FIELDS.indexOf(name);
  return rank === -1 ? LEADING_FIELDS.length : rank;
}

function listFieldTexts([name, value]: [string, unknown]): readonly string[] {
  if (name === VIDEO_FIELD && typeof value === 'string') return [buildYoutubeWatchUrl(value, 0)];
  return TYPED_FIELDS.has(name) ? listTypedTexts(value) : [];
}

// @FollowsBlueprint core-parse-untrusted
export function listTypedTexts(value: unknown): readonly string[] {
  if (typeof value === 'string') return value.trim() === '' ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((each: unknown) => listTypedTexts(each));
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
