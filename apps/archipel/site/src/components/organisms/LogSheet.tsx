import { selectLogFilterLabelKey } from '@site/lib/game-labels.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { LogLine, type LogSeat } from '@site/components/molecules/LogLine';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { type LogEntry, type LogFilter, filterLog } from '@site/lib/log-entries.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LogSheetProps {
  readonly entries: readonly LogEntry[];
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (entry: LogEntry) => string;
  readonly onDismiss: () => void;
}

const FILTERS: readonly { readonly filter: LogFilter; readonly concept: IconConcept }[] = [
  { filter: 'all', concept: 'marker.log' },
  { filter: 'dice', concept: 'action.roll' },
  { filter: 'trades', concept: 'action.trade-with-bank' },
  { filter: 'builds', concept: 'action.place-settlement' },
];

// @FollowsBlueprint organism-presentational
export function LogSheet({ entries, seatOf, sentenceOf, onDismiss }: LogSheetProps) {
  const { t } = useTranslation('log');
  const [filter, setFilter] = useState<LogFilter>('all');
  return (
    <SheetPanel label={t('title')} onDismiss={onDismiss}>
      <div className="flex items-center gap-2">
        {FILTERS.map((entry) => (
          <IconButton
            key={entry.filter}
            concept={entry.concept}
            label={t(selectLogFilterLabelKey(entry.filter))}
            tone={entry.filter === filter ? 'chosen' : 'plain'}
            isPressed={entry.filter === filter}
            size="square"
            onPress={() => setFilter(entry.filter)}
          />
        ))}
        <span className="flex-1" />
        <IconButton concept="ui.close" label={t('close')} size="square" onPress={onDismiss} />
      </div>
      <ol className="flex max-h-[60dvh] flex-col gap-1.5 overflow-y-auto">
        {filterLog(entries, filter).map((entry) => (
          <li key={entry.key}>
            <LogLine
              actor={entry.seat === null ? null : seatOf(entry.seat)}
              parts={entry.parts}
              seatOf={seatOf}
              sentence={sentenceOf(entry)}
              isRefusal={entry.refusal !== null}
            />
          </li>
        ))}
      </ol>
    </SheetPanel>
  );
}
