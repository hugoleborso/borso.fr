import type { i18n as I18n, ParseKeys } from 'i18next';
import { listFieldsChangedMeanwhile } from './change-conflict.utils';
import type { RecordAnswer } from './changed-fields.utils';
import { cutBetweenCharacters } from './visible-characters.utils';

const EMPTY_VALUE = '—';
const MAXIMUM_VALUE_LENGTH = 20;

interface StoredValue {
  readonly labelKey: ParseKeys;
  readonly value: string;
}

export interface StoredField<Stored> {
  readonly field: string;
  readonly labelKey: ParseKeys;
  readonly read: (stored: Stored, locale: string) => string | null;
}

function shorten(value: string | null): string {
  if (value === null || value === '') return EMPTY_VALUE;
  if (value.length <= MAXIMUM_VALUE_LENGTH) return value;
  return `${cutBetweenCharacters(value, MAXIMUM_VALUE_LENGTH)}…`;
}

// @FollowsBlueprint utils-pure-module
export function readStoredValues<Stored>(
  storedFields: readonly StoredField<Stored>[],
  fields: readonly string[],
  stored: Stored,
  locale: string,
): readonly StoredValue[] {
  return storedFields
    .filter(({ field }) => fields.includes(field))
    .map(({ labelKey, read }) => ({
      labelKey,
      value: shorten(read(stored, locale)),
    }));
}

export function describeStoredValues<Stored>(
  { t: translate, language }: Pick<I18n, 't' | 'language'>,
  storedFields: readonly StoredField<Stored>[],
  { stored, refusal }: RecordAnswer<Stored>,
): string {
  const fields = listFieldsChangedMeanwhile(refusal);
  const [first, ...others] = readStoredValues(storedFields, fields, stored, language);
  if (first === undefined) return '';
  const label = translate(first.labelKey);
  if (others.length === 0) return translate('common.stored-value', { label, value: first.value });
  return translate('common.stored-fields', { label, count: others.length });
}
