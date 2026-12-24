import type { Action, ActionType, Refusal } from '@domain/action.types';
import type { EventDieFace } from '@domain/cities/cities.types';
import type { DicePair } from '@domain/dice.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept, ShownConcept } from '@site/components/atoms/game-icons.core';
import { isFigureConcept } from '@site/components/atoms/figure-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { CornerButton } from '@site/components/molecules/CornerButton';
import { DiceFaces } from '@site/components/molecules/DiceFaces';
import { IconButton } from '@site/components/molecules/IconButton';
import { TumblingDice } from '@site/components/molecules/TumblingDice';
import { Board } from '@site/components/organisms/Board';
import { selectCornerLabelKey, selectEventDieLabelKey } from '@site/lib/game-labels.core';
import { type CornerAction, readCornerAction } from '@site/lib/game-screen.core';
import { selectOwnColour } from '@site/lib/panel-status.core';
import { type RefusedSpot, selectReplayedShake } from '@site/lib/refused-spot.core';
import type { PressManner } from '@site/lib/board/board-targets.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { readCornerTally } from '@site/lib/rush-screen.core';
import { useIsWideTable } from '@site/lib/wide-table.hook';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface ShownRefusal {
  readonly id: number;
  readonly refusal: Refusal;
  readonly label: string;
  readonly spot: RefusedSpot | null;
}

export interface ShownReactionBubble {
  readonly id: number;
  readonly reaction: Reaction;
  readonly paint: SeatPaint | null;
}

interface BoardStageProps {
  readonly view: SeatView;
  readonly seatColours: readonly PlayerColour[];
  readonly shownTypes: ReadonlySet<ActionType> | null;
  readonly lastRoll: DicePair | null;
  readonly eventDie: EventDieFace | null;
  readonly isPaused: boolean;
  readonly blockerMover: SeatPaint | null;
  readonly corner: CornerAction;
  readonly clock: ReactNode;
  readonly isSpectating: boolean;
  readonly spectatorCount: number;
  readonly manner: PressManner;
  readonly refusal: ShownRefusal | null;
  readonly plans: readonly PlannedBuild[];
  readonly awaited: Action | null;
  readonly reaction: ShownReactionBubble | null;
  readonly onAction: (action: Action) => void;
  readonly onCorner: () => void;
  readonly onOpenMenu: () => void;
}

const CORNER_CONCEPTS = {
  roll: 'action.roll',
  'end-turn': 'action.end-turn',
  'pass-build-window': 'action.pass-build-window',
  'place-settlement': 'action.place-settlement',
  'place-road': 'action.place-road',
  'vote-done': 'action.vote-done',
  voted: 'action.answer-trade',
  paused: 'ui.pause',
  wait: 'ui.waiting',
} as const satisfies Readonly<Record<CornerAction['kind'], ShownConcept>>;

const EVENT_DIE_CONCEPTS = {
  barbarians: 'marker.barbarians',
  science: 'track.science',
  trade: 'track.trade',
  politics: 'track.politics',
} as const satisfies Readonly<Record<EventDieFace, IconConcept>>;

const CORNER_DIE_SIZE = 30;
const WIDE_CORNER_DIE_SIZE = 52;
const EVENT_ICON_SIZE = 22;
const WIDE_EVENT_ICON_SIZE = 38;

// @FollowsBlueprint organism-presentational
export function BoardStage(props: BoardStageProps) {
  const { t } = useTranslation('game');
  const { refusal, reaction, lastRoll, corner, eventDie, isPaused } = props;
  const ownColour = selectOwnColour(props.view, props.seatColours);
  const isWide = useIsWideTable();
  const roll = props.view.diceHistory.at(-1) ?? null;
  const rollRevision = roll?.revision ?? null;
  const [restedRevision, setRestedRevision] = useState(rollRevision);
  const isTumbling = roll !== null && rollRevision !== restedRevision;
  const isWaiting = readCornerAction(corner) === null;
  const isWatchedByOthers = !props.isSpectating && props.spectatorCount > 0;
  return (
    <div className="relative min-h-0 flex-1">
      <div className={clsx('h-full w-full', selectReplayedShake(refusal))}>
        <Board
          view={props.view}
          onAction={props.onAction}
          seatColours={props.seatColours}
          shownTypes={props.shownTypes}
          manner={props.manner}
          refusal={refusal}
          plans={props.plans}
          awaited={props.awaited}
        />
      </div>
      <div className="absolute top-2 left-2">
        <IconButton
          concept="marker.menu"
          label={t('menu.open')}
          size="round"
          onPress={props.onOpenMenu}
        />
      </div>
      {isWatchedByOthers ? (
        <span
          className="bg-parchment-light/90 text-ink absolute bottom-2 left-2 flex h-8 items-center gap-1 rounded-full px-2 text-sm"
          role="status"
          aria-label={t('spectators', { count: props.spectatorCount })}
        >
          <GameIcon concept="ui.spectator" size={16} />
          <span>{props.spectatorCount}</span>
        </span>
      ) : null}
      {lastRoll === null ? null : (
        <div
          key={rollRevision}
          className={clsx('absolute top-2 right-2 flex items-center gap-1', {
            'animate-dice-arrive': isTumbling,
          })}
        >
          <DiceFaces
            dice={lastRoll}
            size={isWide ? WIDE_CORNER_DIE_SIZE : CORNER_DIE_SIZE}
            label={t('dice.last', { total: lastRoll[0] + lastRoll[1] })}
          />
          {eventDie === null ? null : (
            <span
              className="bg-no text-on-dark shadow-card inline-flex h-[30px] w-[30px] items-center justify-center rounded-[20%] lg:h-13 lg:w-13"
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
      {isTumbling ? (
        <TumblingDice
          key={`tumble-${roll.revision}`}
          dice={roll.dice}
          eventFace={roll.eventDie === null ? null : EVENT_DIE_CONCEPTS[roll.eventDie]}
          onRest={() => setRestedRevision(roll.revision)}
        />
      ) : null}
      {isPaused ? (
        <span
          className="bg-parchment-light shadow-panel pointer-events-none absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1"
          role="status"
          aria-label={t('pause')}
          data-pause
        >
          <GameIcon concept="ui.pause" size={22} />
          <GameIcon concept="marker.blocker" size={22} />
          {props.blockerMover === null ? null : (
            <span data-testid="blocker-mover">
              <ColourDisc fill={props.blockerMover.body} ink={props.blockerMover.ink} size={22} />
            </span>
          )}
        </span>
      ) : null}
      {props.isSpectating ? (
        <span
          className="bg-parchment-light text-ink absolute right-2 bottom-2 flex h-11 items-center gap-1 rounded-full px-3 text-sm"
          role="status"
          aria-label={t('spectating')}
        >
          <GameIcon concept="ui.spectator" size={18} />
          <span>{props.spectatorCount}</span>
        </span>
      ) : (
        <div className="absolute right-2 bottom-2">
          <CornerButton
            concept={CORNER_CONCEPTS[corner.kind]}
            colour={ownColour}
            label={t(selectCornerLabelKey(corner.kind))}
            clock={props.clock}
            tally={readCornerTally(corner)}
            isWide={isWide}
            onPress={isWaiting ? undefined : props.onCorner}
          />
        </div>
      )}
      {refusal === null ? null : (
        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          key={`refusal-${refusal.id}`}
        >
          <span
            className={clsx(
              'animate-pop flex h-16 w-16 items-center justify-center rounded-full',
              isFigureConcept(`refusal.${refusal.refusal}`)
                ? 'bg-parchment-light border-no border-4'
                : 'bg-no text-on-dark',
              { 'sr-only': refusal.spot !== null },
            )}
            role="status"
            aria-label={refusal.label}
          >
            <ConceptIcon concept={`refusal.${refusal.refusal}`} colour={ownColour} size={34} />
          </span>
        </span>
      )}
      {reaction === null ? null : (
        <span
          className="animate-pop bg-parchment-light shadow-panel absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1"
          role="status"
          key={reaction.id}
        >
          {reaction.paint === null ? null : (
            <ColourDisc fill={reaction.paint.body} ink={reaction.paint.ink} size={22} />
          )}
          <GameIcon concept={`reaction.${reaction.reaction}`} size={28} />
        </span>
      )}
    </div>
  );
}
