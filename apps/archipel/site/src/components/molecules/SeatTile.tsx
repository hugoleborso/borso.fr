import { CardBacks } from '@site/components/atoms/CardBacks';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PersonBust } from '@site/components/atoms/PersonBust';
import { RobotFace } from '@site/components/atoms/RobotFace';
import type { PanelState } from '@site/lib/game-screen.core';
import { selectPanelStatusIcon } from '@site/lib/panel-status.core';
import {
  isNamedLook,
  type CountsRoom,
  type SeatLook,
  selectCountsRoom,
  type StripSeat,
} from '@site/lib/seat-strip.core';
import { fitFontInTwoLines } from '@site/lib/text-room.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';

interface SeatTileProps {
  readonly seat: StripSeat;
  readonly name: string;
  readonly label: string;
  readonly look: SeatLook;
  readonly isCrowded: boolean;
  readonly isStretched: boolean;
  readonly isExpanded: boolean | undefined;
  readonly onPress: () => void;
}

const DISC_SIZES: Readonly<Record<SeatLook, number>> = {
  line: 32,
  open: 28,
  'open-over-name': 28,
  beside: 26,
  below: 25,
};
const MARK_CLASS: Readonly<Record<SeatLook, string>> = {
  line: '[--status-drop:-0.25rem]',
  open: '[--status-drop:-0.25rem] narrow:[--status-drop:1px] narrow:[zoom:0.72]',
  'open-over-name': '[--status-drop:1px] [zoom:0.72]',
  beside: '[--status-drop:-0.25rem] [--status-side:0rem]',
  below: '[--status-drop:-0.25rem]',
};
const ROBOT_MARGIN = 2;
const PERSON_SHARE = 0.6;
const STATUS_SIZE = 11;
const CARD_ICON_SIZES: Readonly<Record<CountsRoom['cards'], number>> = {
  line: 16,
  room: 12,
  tight: 9,
};
const NAME_UNDER_WHEN_NARROW_CLASS =
  'narrow:order-last narrow:w-full narrow:flex-none narrow:text-center narrow:text-balance';
const POINTS_CLASS: Readonly<Record<CountsRoom['points'], string>> = {
  line: 'min-w-6 text-right text-[1.4375rem]',
  large: 'text-lg leading-none',
  medium: 'text-base leading-none',
  small: 'text-sm leading-none',
};

const TILE_CLASS: Readonly<Record<SeatLook, string>> = {
  line: 'w-full gap-2.5 pr-3.5 pl-2.5 [--name-most:17px]',
  open: 'flex-1 [--name-most:17px] narrow:flex-wrap narrow:content-center narrow:justify-center narrow:gap-x-2 narrow:px-1 narrow:[--name-most:13px]',
  'open-over-name':
    'flex-1 flex-wrap content-center justify-center gap-x-2 px-1.5 [--name-most:13px] narrow:px-1',
  beside: 'justify-center gap-[3px]',
  below: 'flex-col justify-center gap-0.5',
};

const COUNTS_CLASS: Readonly<Record<SeatLook, string>> = {
  line: 'flex-row-reverse items-center gap-3',
  open: 'flex-col items-center gap-1 narrow:flex-row narrow:gap-1.5',
  'open-over-name': 'items-center gap-1.5',
  beside: 'flex-col items-center gap-1',
  below: 'items-center gap-[3px]',
};

function SeatMark({ panel, size }: { readonly panel: PanelState; readonly size: number }) {
  const paint = paintPlayerColour(panel.colour);
  const status = selectPanelStatusIcon(panel);
  return (
    <span className="relative flex shrink-0" data-seat-face>
      {panel.botLevel === null ? (
        <ColourDisc fill={paint.body} ink={paint.ink} size={size}>
          <PersonBust size={size * PERSON_SHARE} />
        </ColourDisc>
      ) : (
        <RobotFace colour={panel.colour} size={size + ROBOT_MARGIN} />
      )}
      {status === null ? null : (
        <span
          className="bg-panel text-ink ring-ink absolute right-(--status-side,-0.25rem) bottom-(--status-drop) inline-flex size-4 items-center justify-center rounded-full ring-1"
          data-seat-status
        >
          <GameIcon concept={status} size={STATUS_SIZE} />
        </span>
      )}
    </span>
  );
}

function SeatCounts({
  panel,
  look,
  isCrowded,
}: Pick<SeatTileProps, 'look' | 'isCrowded'> & { readonly panel: PanelState }) {
  const room = selectCountsRoom(panel, look, isCrowded);
  return (
    <span
      className={clsx(
        'flex shrink-0 leading-none',
        room.isPacked ? 'items-center gap-px' : COUNTS_CLASS[look],
      )}
    >
      <span className={clsx('font-display', POINTS_CLASS[room.points])} data-points>
        {panel.points}
      </span>
      <span
        className={clsx(
          'text-ink-soft flex items-center',
          room.isPacked ? 'gap-px' : 'gap-0.5',
          room.cards === 'line' ? 'text-row' : 'text-xs',
          'leading-none',
        )}
        data-hand-count
      >
        <CardBacks size={CARD_ICON_SIZES[room.cards]} />
        {panel.handCount}
      </span>
    </span>
  );
}

// @FollowsBlueprint molecule-sized-to-the-fullest-table
export function SeatTile({
  seat: { panel, isOpen },
  name,
  label,
  look,
  isCrowded,
  isStretched,
  isExpanded,
  onPress,
}: SeatTileProps) {
  const isUnder = look === 'open-over-name';
  const isNamed = isNamedLook(look);
  const roomyWidth = look === 'below' ? 'w-15 shrink-0 narrow:w-12' : 'w-15 shrink-0';
  const closedWidth = isCrowded ? 'w-11 shrink-0 narrow:w-10' : roomyWidth;
  const closedRoom = isStretched ? 'flex-1' : closedWidth;
  const openRoom = isCrowded ? 'gap-1.5 px-1.5' : 'gap-[7px] px-2';
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-expanded={isExpanded}
      aria-current={panel.isActive ? 'true' : undefined}
      data-seat={panel.seat}
      className={clsx(
        'pressable focus-ring bg-panel-face rounded-tile shadow-tile flex min-w-0 items-center text-left',
        TILE_CLASS[look],
        { 'ring-sun ring-3': isOpen },
        look === 'open' ? openRoom : null,
        isNamed ? null : closedRoom,
      )}
    >
      <span className={clsx('flex shrink-0', MARK_CLASS[look])}>
        <SeatMark panel={panel} size={DISC_SIZES[look]} />
      </span>
      {isNamed ? (
        <span
          className={clsx(
            '@container min-w-0',
            isUnder ? 'order-last w-full' : 'flex-1',
            look === 'open' && NAME_UNDER_WHEN_NARROW_CLASS,
          )}
        >
          <span
            className={clsx('block leading-[1.12] font-semibold wrap-anywhere', {
              'text-center text-balance': isUnder,
            })}
            style={{ fontSize: fitFontInTwoLines(name, 'var(--name-most)') }}
            data-seat-name
          >
            {name}
          </span>
        </span>
      ) : null}
      <SeatCounts panel={panel} look={look} isCrowded={isCrowded} />
    </button>
  );
}
