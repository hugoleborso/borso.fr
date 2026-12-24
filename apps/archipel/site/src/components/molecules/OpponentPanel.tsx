import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { HeldAwardIcons } from '@site/components/molecules/HeldAwardIcons';
import type { PanelState } from '@site/lib/game-screen.core';
import { listHeldAwards } from '@site/lib/held-awards.core';
import { selectPanelStatusIcon } from '@site/lib/panel-status.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface OpponentPanelProps {
  readonly panel: PanelState;
  readonly name: string;
  readonly label: string;
  readonly isOpen: boolean;
  readonly isNameWhole: boolean;
  readonly onPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function OpponentPanel({
  panel,
  name,
  label,
  isOpen,
  isNameWhole,
  onPress,
}: OpponentPanelProps) {
  const paint = paintPlayerColour(panel.colour);
  const status = selectPanelStatusIcon(panel);
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-expanded={isOpen}
      data-seat={panel.seat}
      className={clsx(
        'pressable rounded-tile shadow-tile bg-parchment flex min-w-0 flex-1 flex-col overflow-hidden text-left',
        { 'outline-gold outline-2': panel.isActive },
        { 'ring-gold ring-2': isOpen },
      )}
    >
      <span
        className={clsx(
          'flex h-6 items-center gap-0.5 px-1.5 leading-6 font-semibold',
          panel.botLevel === null ? 'text-sm' : 'text-xs',
        )}
        style={{ backgroundColor: paint.body, color: paint.ink }}
      >
        {panel.botLevel === null ? null : (
          <GameIcon concept="marker.bot" size={12} className="shrink-0" />
        )}
        <span className="min-w-0 flex-1 truncate">
          {isNameWhole ? name : shortenNickname(name)}
        </span>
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
        <HeldAwardIcons awards={listHeldAwards(panel)} size={16} />
      </span>
    </button>
  );
}
