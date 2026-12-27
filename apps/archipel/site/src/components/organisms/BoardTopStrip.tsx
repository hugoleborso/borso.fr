import type { EventDieFace } from '@domain/cities/cities.types';
import type { DicePair } from '@domain/dice.types';
import { DieFace } from '@site/components/atoms/DieFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { EVENT_DIE_CONCEPTS } from '@site/components/atoms/game-icons.core';
import { IconButton } from '@site/components/molecules/IconButton';
import { TurnClock } from '@site/components/molecules/TurnClock';
import { selectEventDieLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface BoardTopStripProps {
  readonly deadline: string | null;
  readonly dice: DicePair | null;
  readonly eventDie: EventDieFace | null;
  readonly rollRevision: number | null;
  readonly isTumbling: boolean;
  readonly isWide: boolean;
  readonly pause: ReactNode;
  readonly onOpenMenu: () => void;
  readonly onOpenReactions: () => void;
}

const DIE_SIZE = 34;
const WIDE_DIE_SIZE = 44;
const EVENT_ICON_SIZE = 21;
const WIDE_EVENT_ICON_SIZE = 27;
const DIE_CLASS = 'shadow-tile rounded-[26%] inline-flex';

// @FollowsBlueprint organism-presentational
export function BoardTopStrip({
  deadline,
  dice,
  eventDie,
  rollRevision,
  isTumbling,
  isWide,
  pause,
  onOpenMenu,
  onOpenReactions,
}: BoardTopStripProps) {
  const { t } = useTranslation('game');
  return (
    <div
      className="pointer-events-none absolute inset-x-1.5 top-2 flex items-center justify-between *:pointer-events-auto lg:inset-x-5 lg:top-4.5"
      data-testid="board-top-strip"
    >
      <div className="flex items-center gap-2 lg:gap-2.5">
        <IconButton
          concept="marker.menu"
          label={t('menu.open')}
          size="strip"
          onPress={onOpenMenu}
        />
        {deadline === null ? null : <TurnClock deadline={deadline} place="strip" />}
        <IconButton
          concept="marker.reaction"
          label={t('reaction.open')}
          size="strip"
          onPress={onOpenReactions}
        />
        {pause}
      </div>
      {dice === null ? null : (
        <div
          className={clsx('flex gap-[5px] lg:gap-[9px]', { 'animate-dice-arrive': isTumbling })}
          key={rollRevision}
        >
          <span
            role="img"
            aria-label={t('dice.last', { total: dice[0] + dice[1] })}
            className="flex gap-[inherit]"
            data-dice={dice.join('-')}
          >
            {dice.map((value, index) => (
              <span key={index} className={clsx(DIE_CLASS, 'bg-white')}>
                <DieFace value={value} size={isWide ? WIDE_DIE_SIZE : DIE_SIZE} />
              </span>
            ))}
          </span>
          {eventDie === null ? null : (
            <span
              className={clsx(
                DIE_CLASS,
                'bg-destructive text-on-dark size-8.5 items-center justify-center lg:size-11',
              )}
              role="img"
              aria-label={t(selectEventDieLabelKey(eventDie))}
              data-event-die={eventDie}
            >
              <GameIcon
                concept={EVENT_DIE_CONCEPTS[eventDie]}
                size={isWide ? WIDE_EVENT_ICON_SIZE : EVENT_ICON_SIZE}
              />
            </span>
          )}
        </div>
      )}
    </div>
  );
}
