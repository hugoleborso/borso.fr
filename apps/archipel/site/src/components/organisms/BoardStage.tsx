import type { Action, ActionType, Refusal } from '@domain/action.types';
import type { EventDieFace } from '@domain/cities/cities.types';
import type { DicePair } from '@domain/dice.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { EVENT_DIE_CONCEPTS } from '@site/components/atoms/game-icons.core';
import { isFigureConcept } from '@site/components/atoms/figure-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { TumblingDice } from '@site/components/molecules/TumblingDice';
import { Board } from '@site/components/organisms/Board';
import { BoardTopStrip } from '@site/components/organisms/BoardTopStrip';
import { selectOwnColour } from '@site/lib/panel-status.core';
import { type RefusedSpot, selectReplayedShake } from '@site/lib/refused-spot.core';
import type { PressManner } from '@site/lib/board/board-targets.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { selectWatchLabelKey } from '@site/lib/watchers.core';
import { useIsWideTable } from '@site/lib/wide-table.hook';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useState } from 'react';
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
  readonly deadline: string | null;
  readonly isSpectating: boolean;
  readonly spectatorCount: number;
  readonly manner: PressManner;
  readonly refusal: ShownRefusal | null;
  readonly plans: readonly PlannedBuild[];
  readonly awaited: Action | null;
  readonly reaction: ShownReactionBubble | null;
  readonly onAction: (action: Action) => void;
  readonly onOpenMenu: () => void;
  readonly onOpenReactions: () => void;
}

function PauseChip({ mover }: { readonly mover: SeatPaint | null }) {
  const { t } = useTranslation('game');
  return (
    <span
      className="bg-panel shadow-raised flex h-9.5 min-w-0 items-center gap-1.5 rounded-full *:shrink-0 before:w-1.5 after:w-1.5 lg:h-12"
      role="status"
      aria-label={t('pause')}
      data-pause
    >
      <GameIcon concept="ui.pause" size={22} />
      <GameIcon concept="marker.blocker" size={22} />
      {mover === null ? null : (
        <span className="flex" data-testid="blocker-mover">
          <ColourDisc fill={mover.body} ink={mover.ink} size={22} />
        </span>
      )}
    </span>
  );
}

// @FollowsBlueprint organism-presentational
export function BoardStage(props: BoardStageProps) {
  const { t } = useTranslation('game');
  const { refusal, reaction, lastRoll, eventDie, isPaused } = props;
  const ownColour = selectOwnColour(props.view, props.seatColours);
  const isWide = useIsWideTable();
  const roll = props.view.diceHistory.at(-1) ?? null;
  const rollRevision = roll?.revision ?? null;
  const [restedRevision, setRestedRevision] = useState(rollRevision);
  const isTumbling = roll !== null && rollRevision !== restedRevision;
  const watchLabelKey = selectWatchLabelKey(props.isSpectating, props.spectatorCount);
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
      <BoardTopStrip
        rollRevision={rollRevision}
        deadline={props.deadline}
        dice={lastRoll}
        eventDie={eventDie}
        isTumbling={isTumbling}
        isWide={isWide}
        pause={isPaused ? <PauseChip mover={props.blockerMover} /> : null}
        onOpenMenu={props.onOpenMenu}
        onOpenReactions={props.onOpenReactions}
      />
      {watchLabelKey === null ? null : (
        <span
          className="bg-panel/90 text-ink absolute bottom-2 left-2 flex h-8 items-center gap-1 rounded-full px-2 text-sm"
          role="status"
          aria-label={t(watchLabelKey, { count: props.spectatorCount })}
        >
          <GameIcon concept="ui.spectator" size={16} />
          <span>{props.spectatorCount}</span>
        </span>
      )}
      {isTumbling ? (
        <TumblingDice
          key={`tumble-${roll.revision}`}
          dice={roll.dice}
          eventFace={roll.eventDie === null ? null : EVENT_DIE_CONCEPTS[roll.eventDie]}
          onRest={() => setRestedRevision(roll.revision)}
        />
      ) : null}
      {refusal === null ? null : (
        <span
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          key={`refusal-${refusal.id}`}
        >
          <span
            className={clsx(
              'animate-pop flex h-16 w-16 items-center justify-center rounded-full',
              isFigureConcept(`refusal.${refusal.refusal}`)
                ? 'bg-panel border-no border-4'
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
          className="animate-pop bg-panel shadow-panel absolute top-14 left-1/2 lg:top-20 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1"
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
