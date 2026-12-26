import { selectLogFilterLabelKey, selectReactionLabelKey } from '@site/lib/game-labels.core';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { IconButton } from '@site/components/molecules/IconButton';
import { LogLine } from '@site/components/molecules/LogLine';
import type { LogSeat } from '@site/lib/log-line.core';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import type { HeardReaction } from '@site/lib/game-cache.core';
import { type LogEntry, type LogFilter, type LogPart, filterLog } from '@site/lib/log-entries.core';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface LogViewProps {
  readonly entries: readonly LogEntry[];
  readonly pinned: LogEntry | null;
  readonly reactions: readonly HeardReaction[];
  readonly ownColour: PlayerColour | null;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (entry: LogEntry) => string;
  readonly onDismiss: (() => void) | null;
}

const FILTERS: readonly { readonly filter: LogFilter; readonly concept: ShownConcept }[] = [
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
export function LogView({
  entries,
  pinned,
  reactions,
  ownColour,
  seatOf,
  sentenceOf,
  onDismiss,
}: LogViewProps) {
  const { t } = useTranslation('log');
  const { t: translateGame } = useTranslation('game');
  const [filter, setFilter] = useState<LogTab>('all');
  const isReactionTab = filter === 'reactions';
  const renderEntry = (entry: LogEntry) => (
    <LogLine
      actor={entry.seat === null ? null : seatOf(entry.seat)}
      parts={entry.parts}
      seatOf={seatOf}
      sentence={sentenceOf(entry)}
      isRefusal={entry.refusal !== null}
    />
  );
  return (
    <>
      <div className="flex items-center gap-2 narrow:gap-1">
        {FILTERS.map((entry) => (
          <IconButton
            key={entry.filter}
            concept={entry.concept}
            label={t(selectLogFilterLabelKey(entry.filter))}
            figureColour={ownColour}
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
        {onDismiss === null ? null : (
          <>
            <span className="flex-1" />
            <IconButton concept="ui.close" label={t('close')} size="square" onPress={onDismiss} />
          </>
        )}
      </div>
      {pinned === null ? null : renderEntry(pinned)}
      <ol
        className={clsx(
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the log, its lines
          'relative flex flex-col gap-1.5 overflow-y-auto',
          onDismiss === null ? 'min-h-0 flex-1' : 'max-h-[60dvh]',
        )}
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
          : filterLog(entries, filter)
              .filter((entry) => entry.key !== pinned?.key)
              .map((entry) => <li key={entry.key}>{renderEntry(entry)}</li>)}
      </ol>
    </>
  );
}
