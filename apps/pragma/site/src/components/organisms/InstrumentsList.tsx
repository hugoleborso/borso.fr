/** @Feature instruments */

import { closestCenter, DndContext } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { InstrumentIcon } from '@domain/instrument.core';
import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import { INSTRUMENT_ICON_GLYPH } from '../molecules/lineup-slots.core';
import { useLongPressDragSensors } from '../molecules/drag-sensors.hook';
import { useDroppedOrder } from '../molecules/shown-drop.hook';
import { arrangeByIds } from '../molecules/energy-curve.utils';
import { ListRow } from '../molecules/ListRow';
import { restrictToVerticalAxis } from './setlist-editor.utils';

const DRAG_MODIFIERS = [restrictToVerticalAxis];
const ROW_OPENING_BUTTON_CLASS = 'min-w-0 flex-1 gap-2.5 after:absolute after:inset-0';

export interface InstrumentListRow {
  readonly id: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
  readonly familyLabel: string;
}

export interface InstrumentsListProps {
  readonly rows: readonly InstrumentListRow[];
  readonly listLabel: string;
  readonly dragHandleLabel: string;
  readonly deleteLabel: string;
  readonly onSelect: (instrumentId: string) => void;
  readonly onDelete: (instrumentId: string) => void;
  readonly onReorder: (orderedInstrumentIds: readonly string[]) => void;
}

function InstrumentRow(
  props: Omit<InstrumentsListProps, 'rows' | 'listLabel' | 'onReorder'> & {
    readonly row: InstrumentListRow;
  },
): JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.row.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={composeClassName(
        'relative flex min-h-11 items-center gap-2 rounded-md border border-rule bg-leaf px-2 py-1.5 transition-colors hover:border-rule-strong sm:gap-3 sm:px-3',
        isDragging && 'z-20 shadow-cover',
      )}
    >
      <IconButton
        icon="drag"
        label={props.dragHandleLabel}
        size="sm"
        className="relative z-10 shrink-0 cursor-grab touch-none text-ink-faint active:cursor-grabbing"
        {...attributes}
        {...listeners}
      />
      <ListRow
        className={ROW_OPENING_BUTTON_CLASS}
        isChevronShown={false}
        leading={
          <Icon name={INSTRUMENT_ICON_GLYPH[props.row.icon]} size="md" className="shrink-0" />
        }
        onClick={() => props.onSelect(props.row.id)}
      >
        <span className="flex min-w-0 flex-col">
          <RecordName name={props.row.name} className="text-body leading-tight text-ink" />
          <span className="break-words text-label text-ink-soft">{props.row.familyLabel}</span>
        </span>
      </ListRow>
      <IconButton
        icon="trash"
        variant="danger"
        label={props.deleteLabel}
        className="relative z-10 shrink-0"
        onClick={() => props.onDelete(props.row.id)}
      />
    </li>
  );
}

// @FollowsBlueprint organism-presentational
export function InstrumentsList({
  rows,
  listLabel,
  onReorder,
  ...rowProps
}: InstrumentsListProps): JSX.Element {
  const sensors = useLongPressDragSensors({ coordinateGetter: sortableKeyboardCoordinates });

  const { shownIds, drop } = useDroppedOrder(
    rows.map((row) => row.id),
    onReorder,
  );

  return (
    <DndContext
      sensors={sensors}
      modifiers={DRAG_MODIFIERS}
      collisionDetection={closestCenter}
      onDragEnd={drop}
    >
      <SortableContext items={shownIds} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col gap-1.5" aria-label={listLabel}>
          {arrangeByIds(rows, shownIds).map((row) => (
            <InstrumentRow key={row.id} row={row} {...rowProps} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
