/** @Feature setlist-voting */

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../atoms/IconButton';
import { PointsBadge } from '../atoms/PointsBadge';
import { RecordName } from '../atoms/RecordName';

export interface VoteProposalRowProps {
  readonly songId: string;
  readonly title: string;
  readonly points: number;
  readonly position: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly onRemove: () => void;
}

// @FollowsBlueprint organism-presentational
export function VoteProposalRow(props: VoteProposalRowProps): JSX.Element {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.songId,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-dragging={isDragging}
      className="flex flex-wrap items-center justify-end gap-x-2 rounded-lg border border-rule bg-leaf px-3 py-2 low-phone:py-1 low-phone-with-strip:py-0 data-[dragging=true]:relative data-[dragging=true]:z-10 data-[dragging=true]:shadow-raised"
    >
      <div className="flex min-w-0 flex-1 basis-56 items-center gap-2">
        <IconButton
          icon="drag"
          label={t('voting.dragHandle')}
          size="sm"
          className="shrink-0 cursor-grab touch-none text-ink-faint"
          {...attributes}
          {...listeners}
        />
        <span className="w-6 text-right tabular-nums text-ink-soft">{props.position + 1}</span>
        <RecordName name={props.title} className="flex-1 text-ink" />
        <PointsBadge points={props.points} />
      </div>
      <div className="flex shrink-0 gap-2">
        <IconButton
          variant="quiet"
          disabled={props.isFirst}
          onClick={props.onMoveUp}
          icon="chevD"
          label={t('voting.moveUp')}
          className="rotate-180"
        />
        <IconButton
          variant="quiet"
          disabled={props.isLast}
          onClick={props.onMoveDown}
          icon="chevD"
          label={t('voting.moveDown')}
        />
        <IconButton
          variant="quiet"
          onClick={props.onRemove}
          icon="close"
          label={t('voting.removeFromProposal')}
        />
      </div>
    </li>
  );
}
