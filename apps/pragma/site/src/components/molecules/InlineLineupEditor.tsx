/** @Feature setlists */

import type { InstrumentIcon } from '@domain/instrument.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { Icon } from '../atoms/Icon';
import { ScrollList } from '../atoms/ScrollList';
import { INSTRUMENT_ICON_GLYPH, selectInstrumentIdsNamedInWords } from './lineup-slots.core';
import { MemberChip } from './MemberChip';

export interface InlineLineupMemberRow {
  readonly memberId: string;
  readonly firstName: string;
  readonly color: string;
  readonly heldInstrumentIds: readonly string[];
  readonly isChangedTonight: boolean;
}

export interface InlineLineupInstrument {
  readonly id: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
}

export interface InlineLineupEditorProps {
  readonly rows: readonly InlineLineupMemberRow[];
  readonly instruments: readonly InlineLineupInstrument[];
  readonly isOverridingSong: boolean;
  readonly isFocusedOnOpen: boolean;
  readonly onToggle: (memberId: string, instrumentId: string) => void;
  readonly onUseSongLineup: () => void;
}

const CHANGED_MARK_CLASS = 'rounded-sm bg-highlight px-1.5 py-0.5 text-label text-on-highlight';

// @FollowsBlueprint molecule-presentational
export function InlineLineupEditor({
  rows,
  instruments,
  isOverridingSong,
  isFocusedOnOpen,
  onToggle,
  onUseSongLineup,
}: InlineLineupEditorProps): JSX.Element {
  const { t } = useTranslation();
  const namedInWords = selectInstrumentIdsNamedInWords(instruments);
  return (
    <section aria-label={t('lineup.tonight')} className="flex min-h-0 flex-col gap-3">
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 bg-raised">
        <h3 className="m-0 text-label font-medium tracking-wider text-ink-soft uppercase">
          {t('lineup.tonight')}
        </h3>
        {isOverridingSong ? (
          <Button variant="secondary" size="sm" icon="swap" onClick={onUseSongLineup}>
            {t('lineup.useSongLineup')}
          </Button>
        ) : null}
      </div>
      <ScrollList className="flex flex-col gap-3">
        {rows.map((row, rowIndex) => (
          <li key={row.memberId} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <MemberChip memberName={row.firstName} memberColor={row.color} size="md" withName />
              {row.isChangedTonight ? (
                <span className={CHANGED_MARK_CLASS}>{t('lineup.changedTonight')}</span>
              ) : null}
            </div>
            <div
              role="group"
              aria-label={`${row.firstName} — ${t('lineup.instruments')}`}
              className="flex flex-wrap gap-1.5"
            >
              {instruments.map((instrument, instrumentIndex) => (
                <Chip
                  key={instrument.id}
                  data-sheet-focus={
                    isFocusedOnOpen && rowIndex === 0 && instrumentIndex === 0 ? true : undefined
                  }
                  pressed={row.heldInstrumentIds.includes(instrument.id)}
                  onPress={() => onToggle(row.memberId, instrument.id)}
                  aria-label={instrument.name}
                  title={instrument.name}
                >
                  <Icon name={INSTRUMENT_ICON_GLYPH[instrument.icon]} />
                  {namedInWords.has(instrument.id) ? instrument.name : null}
                </Chip>
              ))}
            </div>
          </li>
        ))}
      </ScrollList>
    </section>
  );
}
