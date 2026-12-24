import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { HeldAwardIcons } from '@site/components/molecules/HeldAwardIcons';
import { TurnMark } from '@site/components/molecules/TurnMark';
import type { PanelState } from '@site/lib/game-screen.core';
import { listHeldAwards } from '@site/lib/held-awards.core';
import { clsx } from 'clsx';

type OwnTilePanel = Pick<
  PanelState,
  'colour' | 'isActive' | 'isAwaited' | 'hasLongestRoad' | 'hasLargestArmy' | 'merchantPoints'
>;

interface OwnTileProps {
  readonly panel: OwnTilePanel | null;
  readonly points: number;
  readonly cards: number;
  readonly label: string;
  readonly isNarrow: boolean;
  readonly onPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function OwnTile({ panel, points, cards, label, isNarrow, onPress }: OwnTileProps) {
  const isActive = panel?.isActive === true;
  const isAwaited = panel?.isAwaited === true && !isActive;
  const awards = listHeldAwards(panel);
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-current={isActive ? 'true' : undefined}
      className={clsx(
        'pressable focus-ring bg-parchment-light rounded-tile relative flex h-full shrink-0 flex-col items-center justify-center',
        isActive ? 'turn-glow' : 'shadow-button',
        isNarrow ? 'w-12 lg:w-14' : 'w-16 lg:w-18',
      )}
      data-own-tile
    >
      {panel === null ? null : (
        <ConceptIcon
          concept="action.place-settlement"
          colour={panel.colour}
          size={18}
          className="absolute top-0.5 left-0.5 lg:size-6"
        />
      )}
      <PointsCoin points={points} />
      <span className="flex items-center gap-0.5 text-base leading-4">
        <GameIcon concept="marker.hand" size={14} />
        {cards}
      </span>
      {awards.length === 0 ? null : (
        <span className="flex items-center gap-px">
          <HeldAwardIcons awards={awards} colour={panel?.colour ?? null} size={14} />
        </span>
      )}
      <span className="absolute -top-1 -right-1 flex">
        {isActive ? <TurnMark /> : null}
        {isAwaited ? (
          <span
            className="bg-parchment-light text-ink ring-ink inline-flex size-4 items-center justify-center rounded-full ring-1"
            data-awaited-mark
          >
            <GameIcon concept="marker.clock" size={11} />
          </span>
        ) : null}
      </span>
    </button>
  );
}
