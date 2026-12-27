/** @Feature setlists */

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { PinnedControls } from '../atoms/PinnedControls';
import { RecordName } from '../atoms/RecordName';
import { useDroppedOrder } from '../molecules/shown-drop.hook';
import { EnergyCurve } from '../molecules/EnergyCurve';
import {
  arrangeByIds,
  averageEnergy,
  buildEnergyBars,
  projectOrder,
} from '../molecules/energy-curve.utils';
import { SetlistEntryEnergyField } from '../molecules/SetlistEntryEnergyField';
import {
  describeTotalDuration,
  formatDuration,
  sumKnownDurations,
} from '../molecules/song-duration.utils';
import { joinSummaryItems } from '../molecules/summary-line.utils';
import { isBreakLine } from './setlist-breaks.core';
import { restrictToVerticalAxis } from './setlist-editor.utils';

const DRAG_MODIFIERS = [restrictToVerticalAxis];
const DRAG_ACTIVATION_DISTANCE_PX = 4;
const POSITION_DIGITS = 2;
const TOTAL_DURATION_KEY = {
  minutes: 'home.totalMinutes',
  hoursMinutes: 'home.totalHoursMinutes',
} as const;

export interface OrderRow {
  readonly id: string;
  readonly kind: 'song' | 'break';
  readonly title: string;
  readonly durationSeconds: number | null;
  readonly entryEnergy: number | null;
  readonly songEnergy: number | null;
}

export interface SetlistOrderListProps {
  readonly rows: readonly OrderRow[];
  readonly pinnedArea: HTMLElement | null;
  readonly onReorder: (orderedIds: readonly string[]) => void;
  readonly onEnergyChange: (rowId: string, level: number) => void;
}

interface Lift {
  readonly liftedId: string;
  readonly targetId: string | null;
}

// @FollowsBlueprint organism-presentational
export function SetlistOrderList({
  rows: givenRows,
  pinnedArea,
  onReorder,
  onEnergyChange,
}: SetlistOrderListProps): JSX.Element {
  const { t } = useTranslation();
  const [isCurveShown, setIsCurveShown] = useState(true);
  const [lift, setLift] = useState<Lift | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX } }),
    useSensor(TouchSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { shownIds: rowIds, drop } = useDroppedOrder(
    givenRows.map((row) => row.id),
    onReorder,
  );
  const rows = arrangeByIds(givenRows, rowIds);
  const songRows = rows.filter((row) => !isBreakLine(row));
  const curveIds = lift === null ? rowIds : projectOrder(rowIds, lift.liftedId, lift.targetId);
  const bars = buildEnergyBars(arrangeByIds(songRows, curveIds));
  const average = averageEnergy(bars);
  const totalSeconds = sumKnownDurations(songRows.map((row) => row.durationSeconds));
  const total = totalSeconds === null ? null : describeTotalDuration(totalSeconds);
  const summary = joinSummaryItems([
    average === null ? null : t('setlist.averageEnergy', { value: average }),
    total === null
      ? null
      : t(TOTAL_DURATION_KEY[total.kind], { hours: total.hours, minutes: total.minutes }),
  ]);

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <PinnedControls area={pinnedArea}>
        <div className="flex items-center justify-between gap-2 cramped-room:flex-wrap">
          <Chip pressed={isCurveShown} onPress={() => setIsCurveShown((shown) => !shown)}>
            <Icon name="chart" />
            {t('setlist.energyCurve')}
          </Chip>
          <span className="min-w-0 break-words text-meta text-ink-soft">{summary}</span>
        </div>
        {isCurveShown ? <EnergyCurve bars={bars} liftedId={lift?.liftedId ?? null} /> : null}
      </PinnedControls>
      <DndContext
        sensors={sensors}
        modifiers={DRAG_MODIFIERS}
        collisionDetection={closestCenter}
        onDragStart={(event) => setLift({ liftedId: String(event.active.id), targetId: null })}
        onDragOver={(event) =>
          setLift({
            liftedId: String(event.active.id),
            targetId: event.over === null ? null : String(event.over.id),
          })
        }
        onDragEnd={(event) => {
          setLift(null);
          drop(event);
        }}
        onDragCancel={() => setLift(null)}
      >
        <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
          <ol
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the songs are one list of like rows, the only thing that scrolls on this screen
            className="relative m-0 flex min-h-11 list-none flex-col overflow-y-auto overscroll-contain cramped-room:overscroll-auto p-0 *:shrink-0"
          >
            {rows.map((row) => (
              <SortableOrderRow
                key={row.id}
                row={row}
                position={songRows.indexOf(row) + 1}
                isLifted={lift?.liftedId === row.id}
                onEnergyChange={(level) => onEnergyChange(row.id, level)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

interface SortableOrderRowProps {
  readonly row: OrderRow;
  readonly position: number;
  readonly isLifted: boolean;
  readonly onEnergyChange: (level: number) => void;
}

function SortableOrderRow({
  row,
  position,
  isLifted,
  onEnergyChange,
}: SortableOrderRowProps): JSX.Element {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: row.id,
  });
  const isBreak = isBreakLine(row);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-order-row
      className={composeClassName(
        'flex min-h-11 items-center gap-2 border-b border-rule',
        isBreak && 'border-dashed border-rule-strong bg-sunk',
        isLifted && 'relative z-10 bg-raised shadow-cover',
      )}
    >
      <IconButton
        icon="drag"
        label={t('setlist.dragHandle')}
        className="cursor-grab touch-none text-ink-soft active:cursor-grabbing"
        {...attributes}
        {...listeners}
      />
      {isBreak ? (
        <>
          <span className="flex w-5 shrink-0 justify-end text-ink-soft">
            <Icon name="pause" />
          </span>
          <RecordName
            name={row.title}
            className="my-1 flex-1 font-display text-body leading-tight tracking-wide text-ink-soft uppercase"
          />
        </>
      ) : (
        <SongOrderCells row={row} position={position} onEnergyChange={onEnergyChange} />
      )}
    </li>
  );
}

interface SongOrderCellsProps {
  readonly row: OrderRow;
  readonly position: number;
  readonly onEnergyChange: (level: number) => void;
}

function SongOrderCells({ row, position, onEnergyChange }: SongOrderCellsProps): JSX.Element {
  return (
    <>
      <span className="w-5 shrink-0 text-right font-mono text-label text-ink-faint">
        {String(position).padStart(POSITION_DIGITS, '0')}
      </span>
      <RecordName
        name={row.title}
        className="my-1 flex-1 font-display text-body leading-tight text-ink"
      />
      <SetlistEntryEnergyField
        entryEnergy={row.entryEnergy}
        songEnergy={row.songEnergy}
        onPublish={onEnergyChange}
      />
      <span className="w-10 shrink-0 text-right font-mono text-meta text-ink-soft tabular-nums">
        {row.durationSeconds === null ? '' : formatDuration(row.durationSeconds)}
      </span>
    </>
  );
}
