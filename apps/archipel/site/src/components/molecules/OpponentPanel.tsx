import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import type { PanelState } from '@site/lib/game-screen.core';
import { selectPanelStatusIcon } from '@site/lib/panel-status.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface OpponentPanelProps {
  readonly panel: PanelState;
  readonly name: string;
  readonly label: string;
  readonly isOpen: boolean;
  readonly onPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function OpponentPanel({ panel, name, label, isOpen, onPress }: OpponentPanelProps) {
  const paint = paintPlayerColour(panel.colour);
  const status = selectPanelStatusIcon(panel);
  const hasMerchant = panel.merchantPoints > 0;
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-expanded={isOpen}
      data-seat={panel.seat}
      className={clsx(
        'pressable rounded-panel shadow-panel bg-parchment flex min-w-0 flex-1 flex-col overflow-hidden text-left',
        { 'outline-gold outline-2': panel.isActive },
        { 'ring-gold ring-2': isOpen },
      )}
    >
      <span
        className={clsx(
          'flex h-6 items-center gap-0.5 px-1 leading-6',
          panel.botLevel === null ? 'text-sm' : 'text-xs',
        )}
        style={{ backgroundColor: paint.body, color: paint.ink }}
      >
        {panel.botLevel === null ? null : (
          <GameIcon concept="marker.bot" size={12} className="shrink-0" />
        )}
        <span className="min-w-0 flex-1 truncate">{shortenNickname(name)}</span>
        {status === null ? null : (
          <span className="bg-parchment-light text-ink inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full">
            <GameIcon concept={status} size={11} />
          </span>
        )}
      </span>
      <span className="flex h-8 items-center justify-between gap-1 px-1.5">
        <PointsCoin points={panel.points} />
        <span className="inline-flex items-center gap-0.5 text-base">
          <GameIcon concept="marker.hand" size={16} />
          {panel.handCount}
        </span>
        {panel.hasLongestRoad ? (
          <GameIcon concept="award.longest-road" size={16} className="text-gold-deep" />
        ) : null}
        {panel.hasLargestArmy ? (
          <GameIcon concept="award.largest-army" size={16} className="text-gold-deep" />
        ) : null}
        {hasMerchant ? (
          <GameIcon concept="marker.merchant" size={16} className="text-gold-deep" />
        ) : null}
      </span>
    </button>
  );
}
