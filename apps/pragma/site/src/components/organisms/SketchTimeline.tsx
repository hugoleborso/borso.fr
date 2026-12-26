/** @Feature sketches */

import { DndContext, type DragEndEvent, useDroppable } from '@dnd-kit/core';
import type { JSX, RefObject } from 'react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildClipDragAnnouncements,
  type ClipPosition,
  isTapRightAfterDrag,
  keepOnTimeline,
  NEVER_DRAGGED_AT_MS,
  type SketchTimelineView,
  selectDroppedClip,
  type TimelineClip,
  type TimelineLane,
} from '../../routes/compos/sketch-timeline.core';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { useLongPressDragSensors } from '../molecules/drag-sensors.hook';
import { SketchClipBlock } from '../molecules/SketchClipBlock';

export interface SketchTimelineProps {
  readonly timeline: SketchTimelineView;
  readonly scrollerRef: RefObject<HTMLDivElement | null>;
  readonly clipLabelOf: (clip: TimelineClip) => string;
  readonly onClipMoved: (clipId: string, position: ClipPosition) => void;
  readonly onClipTapped: (clip: TimelineClip) => void;
  readonly onLaneOpened: (laneId: string) => void;
  readonly onAddClip: (laneId: string) => void;
}

const ROW_CLASS = 'border-t border-rule';
const LANE_LABEL_CLASS = `flex scroll-mb-[calc(7.25rem+env(safe-area-inset-bottom))] items-center gap-0.5 lg:scroll-mb-21 ${ROW_CLASS}`;
const LANE_ROWS_CLASS = 'row-span-full grid grid-rows-subgrid';
const DRAG_MODIFIERS = [keepOnTimeline];
const KEYBOARD_DRAG_CODES = { start: ['Space'], cancel: ['Escape'], end: ['Space'] };

interface SketchLaneTrackProps {
  readonly lane: TimelineLane;
  readonly clipLabelOf: (clip: TimelineClip) => string;
  readonly onClipTapped: (clip: TimelineClip) => void;
}

function SketchLaneTrack({ lane, clipLabelOf, onClipTapped }: SketchLaneTrackProps): JSX.Element {
  const { setNodeRef, isOver } = useDroppable({ id: lane.id });
  return (
    <div
      ref={setNodeRef}
      data-lane-id={lane.id}
      className={composeClassName(
        'grid grid-cols-[minmax(0,1fr)]',
        ROW_CLASS,
        isOver && 'bg-hover',
      )}
    >
      {lane.clips.map((clip) => (
        <SketchClipBlock
          key={clip.id}
          clip={clip}
          label={clipLabelOf(clip)}
          onTap={() => onClipTapped(clip)}
        />
      ))}
    </div>
  );
}

// @FollowsBlueprint organism-presentational
export function SketchTimeline({
  timeline,
  scrollerRef,
  clipLabelOf,
  onClipMoved,
  onClipTapped,
  onLaneOpened,
  onAddClip,
}: SketchTimelineProps): JSX.Element {
  const { t } = useTranslation();
  const lastDragEndedAt = useRef(NEVER_DRAGGED_AT_MS);
  const sensors = useLongPressDragSensors({ keyboardCodes: KEYBOARD_DRAG_CODES });

  const dropClip = (event: DragEndEvent): void => {
    lastDragEndedAt.current = Date.now();
    const clips = timeline.lanes.flatMap((lane) => lane.clips);
    const clip = clips.find((candidate) => candidate.id === event.active.id);
    if (clip === undefined) return;
    const laneId = String(event.over?.id ?? clip.laneId);
    document.getElementById(laneId)?.scrollIntoView({ block: 'nearest' });
    const position = selectDroppedClip(clip, event.delta.x, laneId);
    if (position === null) return;
    onClipMoved(clip.id, position);
  };

  const tapClip = (clip: TimelineClip): void => {
    const isEndOfDrag = isTapRightAfterDrag(lastDragEndedAt.current, Date.now());
    if (isEndOfDrag) return;
    onClipTapped(clip);
  };

  return (
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2"
      style={{ gridTemplateRows: `1.5rem repeat(${timeline.lanes.length}, minmax(3rem, auto))` }}
    >
      <ul
        className={composeClassName('m-0 w-32 list-none p-0 sm:w-40', LANE_ROWS_CLASS)}
        aria-label={t('sketch.lanes')}
      >
        <li aria-hidden="true" />
        {timeline.lanes.map((lane) => (
          <li key={lane.id} id={lane.id} className={LANE_LABEL_CLASS}>
            <Button
              icon="edit"
              variant="quiet"
              size="sm"
              className="h-auto min-h-9 min-w-0 flex-1 justify-start px-1.5 py-1 text-left whitespace-normal"
              aria-label={t('sketch.renameLane', { name: lane.name })}
              onClick={() => onLaneOpened(lane.id)}
            >
              <span title={lane.name} className="line-clamp-2 min-w-0 wrap-anywhere">
                {lane.name}
              </span>
            </Button>
            <IconButton
              icon="plus"
              size="sm"
              variant="secondary"
              label={t('sketch.addClip', { name: lane.name })}
              onClick={() => onAddClip(lane.id)}
            />
          </li>
        ))}
      </ul>
      <div
        ref={scrollerRef}
        role="region"
        aria-label={t('sketch.timeline')}
        data-scrolls-sideways
        className={composeClassName(
          'min-w-0 overflow-x-auto overscroll-x-contain',
          LANE_ROWS_CLASS,
        )}
      >
        <div
          className={composeClassName('min-w-full overflow-x-clip', LANE_ROWS_CLASS)}
          style={{ width: timeline.widthPixels }}
        >
          <div className="relative h-6" aria-hidden="true">
            {timeline.ticks.map((tick) => (
              <span
                key={tick.seconds}
                className="absolute top-0 h-full border-l border-rule-strong pl-1 font-mono text-label text-ink-soft"
                style={{ left: tick.leftPixels }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          <DndContext
            sensors={sensors}
            modifiers={DRAG_MODIFIERS}
            accessibility={{
              announcements: buildClipDragAnnouncements(timeline, (key, { clip, lane }) =>
                t(key, { clip, lane }),
              ),
              screenReaderInstructions: { draggable: t('sketch.drag.instructions') },
            }}
            onDragEnd={dropClip}
            onDragCancel={() => {
              lastDragEndedAt.current = Date.now();
            }}
          >
            {timeline.lanes.map((lane) => (
              <SketchLaneTrack
                key={lane.id}
                lane={lane}
                clipLabelOf={clipLabelOf}
                onClipTapped={tapClip}
              />
            ))}
          </DndContext>
        </div>
      </div>
    </div>
  );
}
