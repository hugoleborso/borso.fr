import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { HeldAwardIcons } from '@site/components/molecules/HeldAwardIcons';
import { TurnMark } from '@site/components/molecules/TurnMark';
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
  readonly detailId: string;
  readonly isWide: boolean;
  readonly isNarrowWhenShort: boolean;
  readonly isQuiet: boolean;
  readonly onPress: () => void;
}

const AWARD_SIZE = 15;
const TWO_LINE_AWARD_SIZE = 13;

// @FollowsBlueprint molecule-presentational
export function OpponentPanel({
  panel,
  name,
  label,
  isOpen,
  detailId,
  isWide,
  isNarrowWhenShort,
  isQuiet,
  onPress,
}: OpponentPanelProps) {
  const paint = paintPlayerColour(panel.colour);
  const status = selectPanelStatusIcon(panel);
  const awards = listHeldAwards(panel);
  const isOnTwoLines = !isWide && awards.length > 1;
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-expanded={isOpen}
      aria-controls={isOpen ? detailId : undefined}
      aria-current={panel.isActive ? 'true' : undefined}
      data-seat={panel.seat}
      data-quiet={isQuiet}
      className={clsx(
        'pressable rounded-tile shadow-tile bg-parchment flex min-w-0 flex-1 flex-col overflow-hidden text-left',
        { 'outline-gold outline-3': panel.isActive },
        { 'brightness-90 saturate-60': isQuiet && !isOpen },
        { 'ring-gold ring-2': isOpen },
      )}
    >
      <span
        className={clsx(
          'flex h-6 items-center gap-0.5 px-1.5 leading-6 font-semibold',
          panel.botLevel === null ? 'text-sm' : 'text-xs',
          { 'short:px-1 short:text-xs': isNarrowWhenShort },
        )}
        style={{ backgroundColor: paint.body, color: paint.ink }}
      >
        {panel.botLevel === null ? null : (
          <GameIcon concept="marker.bot" size={12} className="shrink-0" />
        )}
        <span className="min-w-0 flex-1 truncate">{isWide ? name : shortenNickname(name)}</span>
        <span
          className={clsx('flex size-4 shrink-0', { 'short:empty:hidden': isNarrowWhenShort })}
          data-status-slot
        >
          {status === null ? null : (
            <span className="bg-parchment-light text-ink inline-flex size-4 items-center justify-center rounded-full">
              <GameIcon concept={status} size={11} />
            </span>
          )}
        </span>
      </span>
      <span
        className={clsx('flex h-8 min-w-0 items-center gap-0.5 px-1.5', {
          'short:relative short:grid short:grid-cols-[auto_1fr] short:gap-y-0 short:px-1 short:*:first:row-span-2 short:narrow:*:first:size-6 short:narrow:*:first:text-sm':
            isNarrowWhenShort,
        })}
      >
        <PointsCoin points={panel.points} />
        <span
          className={clsx('flex min-w-0 flex-1 flex-wrap items-center justify-end gap-px', {
            'short:order-1 short:flex-nowrap short:pr-0.5': isNarrowWhenShort,
          })}
        >
          {panel.isActive ? (
            <span
              className={clsx('mr-auto flex', {
                'short:absolute short:-top-2 short:left-0': isNarrowWhenShort,
              })}
            >
              <TurnMark isSmall={isOnTwoLines} />
            </span>
          ) : null}
          <HeldAwardIcons
            awards={awards}
            colour={panel.colour}
            size={isOnTwoLines ? TWO_LINE_AWARD_SIZE : AWARD_SIZE}
          />
        </span>
        <span
          className={clsx('inline-flex shrink-0 items-center gap-0.5 text-base', {
            'short:justify-self-end short:text-sm short:leading-4 short:narrow:gap-0 short:narrow:text-xs short:narrow:[&>svg]:size-3':
              isNarrowWhenShort,
          })}
        >
          <GameIcon concept="marker.hand" size={16} />
          {panel.handCount}
        </span>
      </span>
    </button>
  );
}
