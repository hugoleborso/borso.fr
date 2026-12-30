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
  type DiscRoom,
  selectDiscRoom,
  type SeatLook,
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
  readonly room: CountsRoom;
  readonly isCrowded: boolean;
  readonly isStretched: boolean;
  readonly isExpanded: boolean | undefined;
  readonly detailId: string;
  readonly onPress: () => void;
}

const DISC_SIZES: Readonly<Record<SeatLook, number>> = {
  line: 32,
  open: 28,
  'open-over-name': 25,
  beside: 26,
  below: 25,
};
const MARK_CLASS: Readonly<Record<SeatLook, string>> = {
  line: '[--status-drop:-0.25rem]',
  open: '[--status-drop:-0.25rem] narrow:[--status-drop:3px] narrow:[--status-side:-0.125rem] narrow:[zoom:0.64]',
  'open-over-name': '[--status-drop:3px] [--status-side:-0.125rem] [zoom:0.72]',
  beside: '[--status-drop:-0.25rem] [--status-side:0rem]',
  below: '[--status-drop:-0.25rem]',
};
const ROBOT_MARGINS: Readonly<Record<SeatLook, number>> = {
  line: 2,
  open: 0,
  'open-over-name': 0,
  beside: 2,
  below: 2,
};
const PERSON_SHARE = 0.6;
const STATUS_SIZE = 11;
const CARD_ICON_SIZES: Readonly<Record<CountsRoom['cards'], number>> = {
  line: 16,
  room: 12,
  tight: 9,
  packed: 8,
};
const NAME_UNDER_WHEN_NARROW_CLASS =
  'narrow:order-last narrow:w-full narrow:flex-none narrow:text-center narrow:text-balance';
const CARDS_CLASS: Readonly<Record<CountsRoom['cards'], string>> = {
  line: '-my-1 gap-0.5 text-row',
  room: 'gap-0.5 text-xs',
  tight: 'gap-0.5 text-xs',
  packed: 'gap-px text-[0.6875rem]',
};
const TIGHT_DISC_SIZES: Readonly<Record<Exclude<DiscRoom, 'roomy'>, number>> = {
  crowded: 23,
  packed: 22,
};
const CROWDED_RING_ROOM_CLASS = 'mx-px first:ml-0 last:mr-0 narrow:mx-[3px]';
const POINTS_CLASS: Readonly<Record<CountsRoom['points'], string>> = {
  line: 'min-w-6 text-right type-23 [text-box:trim-both_cap_alphabetic]',
  large: 'text-lg leading-4.5',
  medium: 'text-base leading-none',
  small: 'text-sm leading-none',
};

const TILE_CLASS: Readonly<Record<SeatLook, string>> = {
  line: 'w-full gap-2.5 pr-3.5 pl-2.5 [--name-most:17px]',
  open: 'flex-1 [--name-most:17px] narrow:flex-wrap narrow:content-center narrow:justify-center narrow:gap-x-2 narrow:gap-y-[3px] narrow:px-1 narrow:[--name-most:12px]',
  'open-over-name':
    'flex-1 flex-wrap content-center justify-center gap-x-2 gap-y-[3px] px-1.5 [--name-most:12px] narrow:px-1',
  beside: 'justify-center gap-[3px]',
  below: 'flex-col justify-center gap-0.5',
};

const COUNTS_CLASS: Readonly<Record<SeatLook, string>> = {
  line: 'flex-row-reverse items-baseline gap-3',
  open: 'flex-col items-center gap-1 narrow:-my-1 narrow:flex-row narrow:items-baseline narrow:gap-1.5',
  'open-over-name': '-my-1 items-baseline gap-1.5',
  beside: 'flex-col items-center gap-1',
  below: 'items-baseline gap-[3px]',
};

const PACKED_COUNTS_CLASS: Readonly<Record<SeatLook, string>> = {
  ...COUNTS_CLASS,
  open: 'flex-col items-center gap-1 narrow:-my-1 narrow:flex-row narrow:items-baseline',
  'open-over-name': '-my-1 items-baseline gap-1.5 narrow:gap-1',
  below: 'mb-1.5 items-baseline gap-px',
};

function SeatMark({
  panel,
  size,
  look,
}: Pick<SeatTileProps, 'look'> & { readonly panel: PanelState; readonly size: number }) {
  const paint = paintPlayerColour(panel.colour);
  const status = selectPanelStatusIcon(panel);
  return (
    <span
      className="relative flex shrink-0 items-center justify-center *:shrink-0"
      style={{ width: size, height: size }}
      data-seat-face
    >
      {panel.botLevel === null ? (
        <ColourDisc fill={paint.body} ink={paint.ink} size={size}>
          <PersonBust size={size * PERSON_SHARE} />
        </ColourDisc>
      ) : (
        <RobotFace colour={panel.colour} size={size + ROBOT_MARGINS[look]} />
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
  room,
}: Pick<SeatTileProps, 'look' | 'room'> & { readonly panel: PanelState }) {
  return (
    <span
      className={clsx(
        'flex shrink-0 leading-none',
        room.isPacked ? PACKED_COUNTS_CLASS[look] : COUNTS_CLASS[look],
      )}
    >
      <span
        className={clsx('font-display', POINTS_CLASS[room.points])}
        style={room.pointsFont === null ? undefined : { fontSize: room.pointsFont }}
        data-points
      >
        {panel.points}
      </span>
      <span
        className={clsx(
          'text-ink-soft flex items-baseline *:self-center',
          CARDS_CLASS[room.cards],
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
  room,
  isCrowded,
  isStretched,
  isExpanded,
  detailId,
  onPress,
}: SeatTileProps) {
  const isUnder = look === 'open-over-name';
  const isNamed = isNamedLook(look);
  const discRoom = selectDiscRoom(look, room, isCrowded);
  const roomyWidth = look === 'below' ? 'w-15 shrink-0 narrow:w-12' : 'w-15 shrink-0';
  const closedWidth = isCrowded ? 'w-11 shrink-0 narrow:w-10.5' : roomyWidth;
  const crowdedLift = room.isPacked ? null : 'pb-1';
  const closedRoom = isStretched ? 'flex-1' : closedWidth;
  const openRoom = isCrowded ? 'gap-1.5 px-1.5' : 'gap-[7px] px-2';
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-expanded={isExpanded}
      aria-controls={isExpanded === true ? detailId : undefined}
      aria-current={panel.isActive ? 'true' : undefined}
      data-seat={panel.seat}
      className={clsx(
        'pressable focus-ring bg-panel-face rounded-tile shadow-tile flex min-w-0 items-center text-left',
        TILE_CLASS[look],
        isOpen ? ['ring-sun ring-3', isCrowded && isNamed && CROWDED_RING_ROOM_CLASS] : null,
        look === 'open' ? openRoom : null,
        isNamed
          ? { 'narrow:gap-x-[clamp(0.25rem,100%-4.5rem,0.5rem)]! narrow:px-0.5!': room.isPacked }
          : ['@container', closedRoom, isCrowded ? crowdedLift : null],
      )}
    >
      <span
        className={clsx(
          'flex shrink-0',
          discRoom === 'packed' ? '[--status-drop:0px]' : MARK_CLASS[look],
        )}
      >
        <SeatMark
          panel={panel}
          look={look}
          size={discRoom === 'roomy' ? DISC_SIZES[look] : TIGHT_DISC_SIZES[discRoom]}
        />
      </span>
      {isNamed ? (
        <span
          className={clsx(
            '@container min-w-0',
            isUnder ? 'order-last w-full' : 'flex-1',
            look === 'open' && NAME_UNDER_WHEN_NARROW_CLASS,
            room.isPacked && 'narrow:px-0.5',
          )}
        >
          <span
            className={clsx(
              'block font-semibold wrap-anywhere',
              isUnder
                ? 'text-center leading-[1.08] text-balance'
                : 'leading-[1.12] narrow:leading-[1.08]',
            )}
            style={{ fontSize: fitFontInTwoLines(name, 'var(--name-most)') }}
            data-seat-name
          >
            {name}
          </span>
        </span>
      ) : null}
      <SeatCounts panel={panel} look={look} room={room} />
    </button>
  );
}
