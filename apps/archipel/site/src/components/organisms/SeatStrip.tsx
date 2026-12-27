import type { SeatIndex } from '@domain/game-settings.types';
import { DismissLayer } from '@site/components/atoms/DismissLayer';
import { SeatDetail } from '@site/components/molecules/SeatDetail';
import { SeatTile } from '@site/components/molecules/SeatTile';
import { TurnClock } from '@site/components/molecules/TurnClock';
import { listHeldAwards } from '@site/lib/held-awards.core';
import {
  isNamedLook,
  isRowCrowded,
  isRowSpare,
  selectCountsRoom,
  selectSeatLook,
  type SharedClock,
  type StripSeat,
} from '@site/lib/seat-strip.core';
import { useSpokenAwards } from '@site/lib/spoken-names.hook';
import { clsx } from 'clsx';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface SeatStripProps {
  readonly seats: readonly StripSeat[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly isWide: boolean;
  readonly isRush: boolean;
  readonly isCompact: boolean;
  readonly sharedClock: SharedClock | null;
  readonly onOpenOwnSeat: () => void;
}

const LINE_CLASS = 'flex-col gap-[9px] *:h-13.5';
const COMPACT_LINE_CLASS = 'flex-col gap-[7px] *:h-11.5';
const ROW_CLASS = 'px-1 pt-1 pb-0.5 *:h-12.5';
const RUSH_ROW_CLASS = 'px-1 pt-1 pb-0.5 *:h-14';

function selectFrame({
  isWide,
  isRush,
  isCompact,
}: Pick<SeatStripProps, 'isWide' | 'isRush' | 'isCompact'>): string {
  if (isWide) return isCompact ? COMPACT_LINE_CLASS : LINE_CLASS;
  return isRush ? RUSH_ROW_CLASS : ROW_CLASS;
}

// @FollowsBlueprint organism-presentational
export function SeatStrip({
  seats,
  nameOf,
  isWide,
  isRush,
  isCompact,
  sharedClock,
  onOpenOwnSeat,
}: SeatStripProps) {
  const { t } = useTranslation('game');
  const withAwards = useSpokenAwards();
  const detailId = useId();
  const [detailed, setDetailed] = useState<SeatIndex | null>(null);
  const shape = { isWide, isRush, seatCount: seats.length };
  const isCrowded = isRowCrowded(seats.length);
  const isStretched = isRowSpare(seats, sharedClock);
  const opened = seats.find(({ panel, isOwn }) => panel.seat === detailed && !isOwn) ?? null;
  const closed = seats.filter(({ isOpen }) => !isOpen).map(({ panel }) => panel);
  const nameSeat = ({ panel, isOwn, isOpen }: StripSeat) => {
    if (!isOwn) return nameOf(panel.seat);
    return isOpen ? t('panel.yourTurn') : t('panel.me');
  };
  return (
    <div className={clsx('relative shrink-0', { 'z-30': opened !== null })}>
      {opened === null ? null : (
        <DismissLayer tone="light" reach="screen" onDismiss={() => setDetailed(null)} />
      )}
      <div
        className={clsx(
          'relative z-10 flex',
          selectFrame({ isWide, isRush, isCompact }),
          !isWide && (isCrowded ? 'gap-1 narrow:gap-0.5' : 'gap-1.5'),
        )}
      >
        {seats.map((seat) => {
          const { panel, isOwn } = seat;
          const name = nameSeat(seat);
          const look = selectSeatLook(seat, name, shape);
          const isNamed = isNamedLook(look);
          const sharing = isNamed ? [panel] : closed;
          const isDetailed = panel.seat === detailed;
          return (
            <SeatTile
              key={panel.seat}
              seat={seat}
              name={name}
              label={withAwards(
                t('panel.label', {
                  name,
                  points: t('panel.points', { count: panel.points }),
                  cards: t('panel.cards', { count: panel.handCount }),
                }),
                listHeldAwards(panel),
              )}
              look={look}
              room={selectCountsRoom(sharing, look, isCrowded)}
              isCrowded={isCrowded}
              isStretched={isStretched}
              isExpanded={isOwn ? undefined : isDetailed}
              detailId={detailId}
              onPress={isOwn ? onOpenOwnSeat : () => setDetailed(isDetailed ? null : panel.seat)}
            />
          );
        })}
        {sharedClock === null ? null : (
          <TurnClock
            deadline={sharedClock.deadline}
            place={isCrowded ? 'crowded-seats' : 'seats'}
          />
        )}
      </div>
      {opened === null ? null : (
        <div id={detailId} className="animate-pop absolute inset-x-0 top-full z-30 mt-1">
          <SeatDetail panel={opened.panel} name={nameOf(opened.panel.seat)} />
        </div>
      )}
    </div>
  );
}
