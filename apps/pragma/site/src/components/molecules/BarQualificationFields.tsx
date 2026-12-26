import {
  AVAILABLE_SUPPORTS,
  type AvailableSupport,
  BAR_STATUSES,
  type BarStatus,
  CONCERT_MOODS,
  type ConcertMood,
} from '@domain/bar-profile.core';
/** @Feature bars */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AVAILABLE_SUPPORT_KEY,
  BAR_STATUS_KEY,
  CONCERT_MOOD_KEY,
  parseBarStatus,
  parseConcertMood,
  toggleSupport,
} from '../../routes/bars/bar-form.core';
import { isListedRecordGone } from '../../lib/missing-record.utils';
import { Select } from '../atoms/Select';

const FIELD_LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const FIELD_CLASS = 'flex min-w-0 flex-col gap-1.5 low-phone:gap-0.5';
const CHECKBOX_LABEL_CLASS =
  'inline-flex items-center gap-1.5 min-h-11 text-meta text-ink cursor-pointer';

export interface BarOwnerOption {
  readonly id: string;
  readonly firstName: string;
}

export interface BarStatusFieldProps {
  readonly value: BarStatus;
  readonly onChange: (status: BarStatus) => void;
  readonly onBlur: () => void;
}

// @FollowsBlueprint molecule-presentational
export function BarStatusField({ value, onChange, onBlur }: BarStatusFieldProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className={FIELD_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor="bar-status">
        {t('bars.status')}
      </label>
      <Select
        id="bar-status"
        value={value}
        options={BAR_STATUSES.map((status) => ({
          value: status,
          label: t(BAR_STATUS_KEY[status]),
        }))}
        onSelect={(picked) => {
          const status = parseBarStatus(picked);
          if (status === null) throw new TypeError('unknown bar status');
          onChange(status);
        }}
        onBlur={onBlur}
      />
    </div>
  );
}

export interface BarOwnerFieldProps {
  readonly owners: readonly BarOwnerOption[] | undefined;
  readonly value: string;
  readonly onChange: (ownerMemberId: string) => void;
  readonly onBlur: () => void;
}

// @FollowsBlueprint molecule-presentational
export function BarOwnerField({
  owners,
  value,
  onChange,
  onBlur,
}: BarOwnerFieldProps): JSX.Element | null {
  const { t } = useTranslation();
  if (owners === undefined) return null;
  const isOwnerGone = isListedRecordGone(owners, value);
  return (
    <div className={FIELD_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor="bar-owner">
        {t('bars.owner')}
      </label>
      <Select
        id="bar-owner"
        value={value}
        options={[
          { value: '', label: t('bars.ownerNone') },
          ...owners.map((owner) => ({ value: owner.id, label: owner.firstName })),
          ...(isOwnerGone ? [{ value, label: t('takes.formerMember') }] : []),
        ]}
        onSelect={onChange}
        onBlur={onBlur}
      />
    </div>
  );
}

export interface ConcertMoodFieldProps {
  readonly value: ConcertMood | '';
  readonly onChange: (mood: ConcertMood | '') => void;
  readonly onBlur: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConcertMoodField({ value, onChange, onBlur }: ConcertMoodFieldProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className={FIELD_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor="bar-mood">
        {t('bars.mood')}
      </label>
      <Select
        id="bar-mood"
        value={value}
        options={[
          { value: '', label: t('bars.moodUnknown') },
          ...CONCERT_MOODS.map((mood) => ({ value: mood, label: t(CONCERT_MOOD_KEY[mood]) })),
        ]}
        onSelect={(picked) => {
          const mood = parseConcertMood(picked);
          if (mood === null) throw new TypeError('unknown concert mood');
          onChange(mood);
        }}
        onBlur={onBlur}
      />
    </div>
  );
}

export interface AvailableSupportFieldProps {
  readonly value: readonly AvailableSupport[];
  readonly onChange: (supports: AvailableSupport[]) => void;
  readonly onBlur: () => void;
}

// @FollowsBlueprint molecule-presentational
export function AvailableSupportField({
  value,
  onChange,
  onBlur,
}: AvailableSupportFieldProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className={FIELD_CLASS}>
      <span className={FIELD_LABEL_CLASS}>{t('bars.support')}</span>
      <div className="flex flex-wrap gap-x-3" role="group" aria-label={t('bars.support')}>
        {AVAILABLE_SUPPORTS.map((support) => (
          <label key={support} className={CHECKBOX_LABEL_CLASS}>
            <input
              type="checkbox"
              checked={value.includes(support)}
              onChange={() => onChange(toggleSupport(value, support))}
              onBlur={onBlur}
              className="size-4 accent-accent"
            />
            {t(AVAILABLE_SUPPORT_KEY[support])}
          </label>
        ))}
      </div>
    </div>
  );
}
