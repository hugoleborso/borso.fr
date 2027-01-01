import {
  MAXIMUM_STATIONS,
  MAXIMUM_STATION_NAME_LENGTH,
  MAXIMUM_TYPED_NUMBER_LENGTH,
} from '@domain/registration-limits.core';
import { selectLabel } from '../../lib/label.utils';
import { useState } from 'react';
import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { StationDto } from '../../lib/race.types';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { FormField } from '../molecules/FormField';
import {
  addStation,
  buildStationCode,
  formatStationKilometres,
  isStationListFull,
  removeStation,
  type StationDraft,
} from './station-list.utils';

const EMPTY_DRAFT: StationDraft = { name: '', kilometres: '' };

interface StationListEditorProps {
  readonly stations: readonly StationDto[];
  readonly locale: string;
  readonly onStationsChange: (stations: readonly StationDto[]) => void;
}

// @FollowsBlueprint organism-presentational
export function StationListEditor({ stations, locale, onStationsChange }: StationListEditorProps) {
  const { t } = useTranslation();
  const isListFull = isStationListFull(stations);
  const [draft, setDraft] = useState<StationDraft>(EMPTY_DRAFT);
  const [isDraftRefused, setIsDraftRefused] = useState(false);

  return (
    <div
      role="group"
      aria-label={t('admin.config.stations')}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 short:gap-1"
    >
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The stations are the one list of this tab.
        className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink p-0"
      >
        <Show when={stations.length === 0}>
          <li className="px-3 py-3 font-mono text-[12px] text-ink-3">
            {t('admin.config.no-station')}
          </li>
        </Show>
        {stations.map((station, index) => (
          <li
            key={station.id}
            className="flex min-h-12 items-center gap-3 border-b border-line px-3 py-1 last:border-b-0"
          >
            <span className="w-8 font-mono text-[12px] font-semibold">
              {buildStationCode(index)}
            </span>
            <span className="min-w-0 flex-1 break-words leading-tight">{station.name}</span>
            <span className="font-mono text-[12px] tabular-nums">
              {t('admin.config.station-km', {
                kilometres: formatStationKilometres(station.distanceMeters, locale),
              })}
            </span>
            <button
              type="button"
              className="flex min-h-11 min-w-11 items-center justify-center text-danger"
              aria-label={t('admin.config.remove-station', { name: station.name })}
              onClick={() => {
                onStationsChange(removeStation(stations, station.id));
              }}
            >
              <Icon name="close" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[minmax(0,1fr)_104px] items-end gap-2">
        <FormField
          id="station-name"
          label={t('admin.config.station-name')}
          maximumLength={MAXIMUM_STATION_NAME_LENGTH}
          value={draft.name}
          onValueChange={(name) => {
            setDraft({ ...draft, name });
          }}
        />
        <FormField
          maximumLength={MAXIMUM_TYPED_NUMBER_LENGTH}
          id="station-kilometres"
          label={t('admin.config.station-kilometres')}
          value={draft.kilometres}
          onValueChange={(kilometres) => {
            setDraft({ ...draft, kilometres });
          }}
        />
      </div>
      <Show when={isDraftRefused}>
        <ErrorText>{t('admin.config.station-invalid')}</ErrorText>
      </Show>
      <button
        type="button"
        disabled={isListFull}
        className="flex min-h-11 shrink-0 items-center justify-center gap-2 border-2 border-ink bg-bg-elev font-mono text-[12px] font-semibold uppercase disabled:opacity-50"
        onClick={() => {
          const next = addStation(stations, draft);
          setIsDraftRefused(next === null);
          for (const added of listPresent(next)) {
            onStationsChange(added);
            setDraft(EMPTY_DRAFT);
          }
        }}
      >
        {t(selectLabel(isListFull, 'admin.config.stations-full', 'admin.config.add-station'), {
          maximum: MAXIMUM_STATIONS,
        })}
      </button>
    </div>
  );
}
