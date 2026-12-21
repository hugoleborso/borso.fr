import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { PanelState } from '@site/lib/game-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface SeatDetailProps {
  readonly panel: PanelState;
  readonly name: string;
}

interface DetailCell {
  readonly concept: IconConcept;
  readonly value: number;
  readonly isGold?: boolean;
}

function listCells(panel: PanelState): DetailCell[] {
  return [
    { concept: 'marker.victory-point', value: panel.points, isGold: true },
    { concept: 'marker.hand', value: panel.handCount },
    { concept: 'action.buy-development-card', value: panel.developmentCardCount },
    { concept: 'marker.road-length', value: panel.roadLength },
    { concept: 'development-card.knight', value: panel.playedKnights },
    { concept: 'action.place-settlement', value: panel.supply.settlements },
    { concept: 'action.place-city', value: panel.supply.cities },
    { concept: 'action.place-road', value: panel.supply.roads },
  ];
}

// @FollowsBlueprint molecule-presentational
export function SeatDetail({ panel, name }: SeatDetailProps) {
  const paint = paintPlayerColour(panel.colour);
  return (
    <div
      className="bg-parchment rounded-panel shadow-panel animate-pop overflow-hidden"
      data-seat-detail={panel.seat}
    >
      <div
        className="flex h-9 items-center gap-2 px-3 text-lg"
        style={{ backgroundColor: paint.body, color: paint.ink }}
      >
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {panel.botLevel === null ? null : (
          <GameIcon concept={`bot-level.${panel.botLevel}`} size={18} />
        )}
        <GameIcon concept={panel.isConnected ? 'ui.connected' : 'ui.disconnected'} size={18} />
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-2">
        {listCells(panel).map((cell) => (
          <span
            key={cell.concept}
            className={clsx(
              'rounded-card flex h-10 items-center justify-center gap-1.5 text-lg',
              cell.isGold === true ? 'bg-gold text-gold-ink' : 'bg-paper-row/70',
            )}
          >
            <GameIcon concept={cell.concept} size={18} />
            {cell.value}
          </span>
        ))}
      </div>
    </div>
  );
}
