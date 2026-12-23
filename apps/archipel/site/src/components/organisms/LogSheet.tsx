import { selectLogFilterLabelKey, selectReactionLabelKey } from '@site/lib/game-labels.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { LogLine, type LogSeat } from '@site/components/molecules/LogLine';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { HeardReaction } from '@site/lib/game-cache.core';
import { type LogEntry, type LogFilter, type LogPart, filterLog } from '@site/lib/log-entries.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LogSheetProps {
  readonly entries: readonly LogEntry[];
  readonly reactions: readonly HeardReaction[];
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

type LogTab = LogFilter | 'reactions';

function listReactionParts(heard: HeardReaction): LogPart[] {
  return [
    ...(heard.from === null ? [{ kind: 'icon', concept: 'ui.spectator' } as const] : []),
    { kind: 'icon', concept: `reaction.${heard.reaction}` },
    ...(heard.target === null ? [] : [{ kind: 'seat', seat: heard.target } as const]),
  ];
}

// @FollowsBlueprint organism-presentational
export function LogSheet({ entries, reactions, seatOf, sentenceOf, onDismiss }: LogSheetProps) {
  const { t } = useTranslation('log');
  const { t: translateGame } = useTranslation('game');
  const [filter, setFilter] = useState<LogTab>('all');
  const isReactionTab = filter === 'reactions';
  return (
    <SheetPanel dim="medium" label={t('title')} onDismiss={onDismiss}>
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
        <IconButton
          concept="marker.reaction"
          label={t('filter.reactions')}
          tone={filter === 'reactions' ? 'chosen' : 'plain'}
          isPressed={filter === 'reactions'}
          size="square"
          onPress={() => setFilter('reactions')}
        />
        <span className="flex-1" />
        <IconButton concept="ui.close" label={t('close')} size="square" onPress={onDismiss} />
      </div>
      <ol
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the sheet, the lines of the log
        className="relative flex max-h-[60dvh] flex-col gap-1.5 overflow-y-auto"
      >
        {isReactionTab
          ? reactions.map((heard) => (
              <li key={heard.id}>
                <LogLine
                  actor={heard.from === null ? null : seatOf(heard.from)}
                  parts={listReactionParts(heard)}
                  seatOf={seatOf}
                  sentence={translateGame(selectReactionLabelKey(heard.reaction))}
                />
              </li>
            ))
          : filterLog(entries, filter).map((entry) => (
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
