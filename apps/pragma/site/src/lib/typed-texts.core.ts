const TYPED_FIELDS = [
  'title',
  'name',
  'firstName',
  'label',
  'text',
  'body',
  'venue',
  'artist',
  'album',
  'notes',
  'note',
  'comment',
  'details',
  'structureNotes',
  'gimmickNotes',
  'message',
  'prizeLabel',
  'keyOverride',
  'model',
  'placement',
  'city',
  'contactName',
  'contactPhone',
  'contactEmail',
  'phone',
  'email',
  'url',
  'charts',
  'externalLinks',
] as const;

// @FollowsBlueprint core-parse-untrusted
export function listTypedTexts(value: unknown): readonly string[] {
  if (typeof value === 'string') return value.trim() === '' ? [] : [value];
  if (Array.isArray(value)) return value.flatMap(listTypedTexts);
  if (typeof value !== 'object' || value === null) return [];
  return TYPED_FIELDS.flatMap((field) => listTypedTexts(Reflect.get(value, field)));
}
