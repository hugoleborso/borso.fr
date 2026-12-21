import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { selectBotLabelKey } from '@site/lib/game-labels.core';
import type { PanelState } from '@site/lib/game-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

interface SeatDetailProps {
  readonly panel: PanelState;
  readonly name: string;
}

type DetailLabelKey =
  | 'sheet.points'
  | 'sheet.cards'
  | 'sheet.developmentCards'
  | 'sheet.roadLength'
  | 'sheet.knights'
  | 'sheet.settlements'
  | 'sheet.cities'
  | 'sheet.roads';

interface DetailCell {
  readonly concept: IconConcept;
  readonly labelKey: DetailLabelKey;
  readonly value: number;
  readonly isGold?: boolean;
}

function listCells(panel: PanelState): DetailCell[] {
  return [
    {
      concept: 'marker.victory-point',
      labelKey: 'sheet.points',
      value: panel.points,
      isGold: true,
    },
    { concept: 'marker.hand', labelKey: 'sheet.cards', value: panel.handCount },
    {
      concept: 'action.buy-development-card',
      labelKey: 'sheet.developmentCards',
      value: panel.developmentCardCount,
    },
    { concept: 'marker.road-length', labelKey: 'sheet.roadLength', value: panel.roadLength },
    { concept: 'development-card.knight', labelKey: 'sheet.knights', value: panel.playedKnights },
    {
      concept: 'action.place-settlement',
      labelKey: 'sheet.settlements',
      value: panel.supply.settlements,
    },
    { concept: 'action.place-city', labelKey: 'sheet.cities', value: panel.supply.cities },
    { concept: 'action.place-road', labelKey: 'sheet.roads', value: panel.supply.roads },
  ];
}

// @FollowsBlueprint molecule-presentational
export function SeatDetail({ panel, name }: SeatDetailProps) {
  const { t } = useTranslation('game');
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
          <span role="img" aria-label={t(selectBotLabelKey(panel.botLevel))}>
            <GameIcon concept={`bot-level.${panel.botLevel}`} size={18} />
          </span>
        )}
        <span
          role="img"
          aria-label={t(panel.isConnected ? 'sheet.connected' : 'sheet.disconnected')}
        >
          <GameIcon concept={panel.isConnected ? 'ui.connected' : 'ui.disconnected'} size={18} />
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-2">
        {listCells(panel).map((cell) => (
          <span
            key={cell.concept}
            role="img"
            aria-label={t(cell.labelKey, { count: cell.value })}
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
