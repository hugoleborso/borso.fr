/** @Feature songs */

import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { SourceTrackInput } from '@domain/source-track.core';
import { type JSX, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlbumCover } from '../atoms/AlbumCover';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { useLongPressDragSensors } from '../molecules/drag-sensors.hook';
import { projectOrder } from '../molecules/energy-curve.utils';
import { EstimatedDurationField } from '../molecules/EstimatedDurationField';
import { Sheet } from '../molecules/Sheet';
import { restrictToVerticalAxis } from './setlist-editor.utils';
import { SongSearch } from './SongSearch';
import {
  addTrack,
  isDurationAsked,
  isSourceTrackListFull,
  orderTracks,
  removeTrack,
  type SourceTracksDraft,
  typeDuration,
} from './source-tracks-field.core';

export interface SongSourceTracksFieldProps {
  readonly value: SourceTracksDraft;
  readonly onChange: (next: SourceTracksDraft) => void;
}

const DRAG_MODIFIERS = [restrictToVerticalAxis];

interface SourceTrackRowProps {
  readonly track: SourceTrackInput;
  readonly onRemove: () => void;
}

function SourceTrackRow({ track, onRemove }: SourceTrackRowProps): JSX.Element {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: track.deezerTrackId,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={composeClassName(
        'flex min-h-14 items-center gap-2 py-1 max-sm:short-screen:min-h-11 max-sm:short-screen:py-0 sm:gap-3',
        isDragging && 'opacity-40',
      )}
    >
      <IconButton
        icon="drag"
        label={t('catalog.sourceTracks.dragHandle', { title: track.title })}
        className="shrink-0 cursor-grab touch-none text-ink-faint active:cursor-grabbing"
        {...attributes}
        {...listeners}
      />
      <AlbumCover title={track.title} deezerAlbumId={track.deezerAlbumId} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-title leading-tight break-words">{track.title}</span>
        <span className="text-meta break-words text-ink-soft">{track.artist}</span>
      </span>
      <IconButton
        icon="close"
        label={t('catalog.sourceTracks.remove', { title: track.title })}
        className="shrink-0"
        onClick={onRemove}
      />
    </li>
  );
}

// @FollowsBlueprint organism-presentational
export function SongSourceTracksField({
  value,
  onChange,
}: SongSourceTracksFieldProps): JSX.Element {
  const { t } = useTranslation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const durationFieldId = useId();
  const sensors = useLongPressDragSensors({ coordinateGetter: sortableKeyboardCoordinates });
  const title = t('catalog.sourceTracks.title');
  const { sourceTracks } = value;
  const trackIds = sourceTracks.map((track) => track.deezerTrackId);
  const isEmpty = sourceTracks.length === 0;
  const isAskingDuration = isDurationAsked(value);
  const isFull = isSourceTrackListFull(sourceTracks);

  const dropTrack = ({ active, over }: DragEndEvent): void => {
    const targetId = over === null ? null : String(over.id);
    onChange(orderTracks(value, projectOrder(trackIds, String(active.id), targetId)));
  };

  const pickTrack = (hit: SourceTrackInput): void => {
    const next = addTrack(value, hit);
    const hasRoomLeft = !isSourceTrackListFull(next.sourceTracks);
    onChange(next);
    setIsSearchOpen(hasRoomLeft);
  };

  return (
    <section
      aria-label={title}
      className={composeClassName(
        'flex',
        isEmpty
          ? 'shrink-0 items-center justify-between gap-3'
          : 'min-h-31 flex-col max-sm:short-screen:min-h-28',
      )}
    >
      <h2 className={composeClassName('m-0 shrink-0', FIELD_LABEL_CLASS)}>{title}</h2>
      {isEmpty ? null : (
        <DndContext
          sensors={sensors}
          modifiers={DRAG_MODIFIERS}
          collisionDetection={closestCenter}
          onDragEnd={dropTrack}
        >
          <SortableContext items={trackIds} strategy={verticalListSortingStrategy}>
            <ol
              aria-label={title}
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the source tracks, the one list of a form whose page does not scroll
              className="m-0 min-h-14 list-none max-sm:short-screen:min-h-11 divide-y divide-rule overflow-y-auto p-0"
            >
              {sourceTracks.map((track) => (
                <SourceTrackRow
                  key={track.deezerTrackId}
                  track={track}
                  onRemove={() => onChange(removeTrack(value, track.deezerTrackId))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-3 pt-1.5">
        {isFull ? null : (
          <Button icon="plus" variant="secondary" onClick={() => setIsSearchOpen(true)}>
            {t('common.add')}
          </Button>
        )}
        {isAskingDuration ? (
          <div className="ml-auto">
            <EstimatedDurationField
              id={durationFieldId}
              durationSeconds={value.durationSeconds}
              onType={(typedSeconds) => onChange(typeDuration(value, typedSeconds))}
            />
          </div>
        ) : null}
      </div>
      {isSearchOpen ? (
        <Sheet
          title={t('catalog.sourceTracks.search')}
          label={t('catalog.sourceTracks.search')}
          size="full"
          onClose={() => setIsSearchOpen(false)}
        >
          <div data-fits-sheet className="flex min-h-0 flex-1 flex-col">
            <SongSearch onPick={pickTrack} addedDeezerTrackIds={trackIds} />
          </div>
        </Sheet>
      ) : null}
    </section>
  );
}
