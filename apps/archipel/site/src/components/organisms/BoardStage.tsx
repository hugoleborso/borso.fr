import type { Action, ActionType, Refusal } from '@domain/action.types';
import type { DicePair } from '@domain/dice.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { CornerButton } from '@site/components/molecules/CornerButton';
import { DiceFaces } from '@site/components/molecules/DiceFaces';
import { IconButton } from '@site/components/molecules/IconButton';
import { Board } from '@site/components/organisms/Board';
import { selectCornerLabelKey } from '@site/lib/game-labels.core';
import { type CornerAction, readCornerAction } from '@site/lib/game-screen.core';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface ShownRefusal {
  readonly id: number;
  readonly refusal: Refusal;
  readonly label: string;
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
  readonly corner: CornerAction;
  readonly clock: string | null;
  readonly isSpectating: boolean;
  readonly spectatorCount: number;
  readonly refusal: ShownRefusal | null;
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
  wait: 'ui.waiting',
} as const;

// @FollowsBlueprint organism-presentational
export function BoardStage(props: BoardStageProps) {
  const { t } = useTranslation('game');
  const { refusal, reaction, lastRoll, corner } = props;
  const hasRefusal = refusal !== null;
  const isWaiting = readCornerAction(corner) === null;
  const isWatchedByOthers = !props.isSpectating && props.spectatorCount > 0;
  return (
    <div className="relative min-h-0 flex-1">
      <div
        className={clsx('h-full w-full', { 'animate-shake': hasRefusal })}
        key={`board-${refusal?.id ?? 0}`}
      >
        <Board
          view={props.view}
          onAction={props.onAction}
          onChoice={(actions) => {
            const [first] = actions;
            if (first === undefined) return;
            props.onAction(first);
          }}
          seatColours={props.seatColours}
          shownTypes={props.shownTypes}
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
          <span className="font-display">{props.spectatorCount}</span>
        </span>
      ) : null}
      {lastRoll === null ? null : (
        <div className="absolute top-2 right-2">
          <DiceFaces
            dice={lastRoll}
            size={30}
            label={t('dice.last', { total: lastRoll[0] + lastRoll[1] })}
          />
        </div>
      )}
      {props.isSpectating ? (
        <span
          className="bg-parchment-light text-ink absolute right-2 bottom-2 flex h-11 items-center gap-1 rounded-full px-3 text-sm"
          role="status"
          aria-label={t('spectating')}
        >
          <GameIcon concept="ui.spectator" size={18} />
          <span className="font-display">{props.spectatorCount}</span>
        </span>
      ) : (
        <div className="absolute right-2 bottom-2">
          <CornerButton
            concept={CORNER_CONCEPTS[corner.kind]}
            label={t(selectCornerLabelKey(corner.kind))}
            tone={isWaiting ? 'wait' : 'go'}
            clock={props.clock}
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
            className="animate-pop bg-no text-on-dark flex h-16 w-16 items-center justify-center rounded-full"
            role="status"
            aria-label={refusal.label}
          >
            <GameIcon concept={`refusal.${refusal.refusal}`} size={34} />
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
