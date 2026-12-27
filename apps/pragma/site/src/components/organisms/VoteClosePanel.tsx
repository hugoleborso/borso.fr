/** @Feature setlist-voting */

import { closestCenter, DndContext } from '@dnd-kit/core';
import { findKnown, listStillThere, type RowsById } from '../../lib/found-row.utils';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ItemSeen } from '../../lib/queries/setlists.utils';
import type { VoteClosing } from '../../lib/queries/voting.queries';
import type { SongTally } from '../../lib/queries/voting.utils';
import { Button } from '../atoms/Button';
import { IconButton } from '../atoms/IconButton';
import { BottomActions } from '../atoms/BottomActions';
import { useDroppedOrder } from '../molecules/shown-drop.hook';
import { useLongPressDragSensors } from '../molecules/drag-sensors.hook';
import { RecordName } from '../atoms/RecordName';
import { SectionTabs } from '../molecules/SectionTabs';
import type { TallySong } from './VoteTally';
import { listChangesSince } from './vote-close-changes.core';
import { VoteProposalRow } from './VoteProposalRow';

export interface VoteClosePanelProps {
  readonly proposal: readonly SongTally[];
  readonly tallies: readonly SongTally[];
  readonly songsById: RowsById<TallySong>;
  readonly addableSongs: readonly TallySong[];
  readonly targetSongCount: number;
  readonly itemsHeld: readonly ItemSeen[];
  readonly itemsRefused: readonly ItemSeen[];
  readonly isClosing: boolean;
  readonly onClose: (closing: VoteClosing) => void;
  readonly onCancel: () => void;
}

type ProposalPart = 'kept' | 'left-out';

// @FollowsBlueprint organism-mutation-panel
export function VoteClosePanel({
  proposal,
  tallies,
  songsById,
  addableSongs,
  targetSongCount,
  itemsHeld,
  itemsRefused,
  isClosing,
  onClose,
  onCancel,
}: VoteClosePanelProps): JSX.Element {
  const { t } = useTranslation();
  const [itemsSeen] = useState(itemsHeld);
  const [changedSongIds, setKeptSongIds] = useState<readonly string[] | null>(null);
  const keptSongIds = listStillThere(
    songsById,
    changedSongIds ?? proposal.map(({ songId }) => songId),
  );
  const [shownPart, setShownPart] = useState<ProposalPart>('kept');
  const move = (from: number, target: number): void =>
    setKeptSongIds(arrayMove(keptSongIds, from, target));
  const { drop } = useDroppedOrder(keptSongIds, setKeptSongIds);
  const sensors = useLongPressDragSensors({ coordinateGetter: sortableKeyboardCoordinates });

  const [firstChange, ...otherChanges] = listChangesSince(
    itemsRefused,
    itemsSeen,
    songsById,
    t('setlist.break.orderTitle'),
  );
  const changeSentence = [
    firstChange === undefined ? '' : t(firstChange.key, { title: firstChange.title }),
    otherChanges.length === 0
      ? ''
      : t('voting.changedSince.others', { count: otherChanges.length }),
  ].join('');
  const isOverTarget = keptSongIds.length > targetSongCount;
  const leftOutSongs = addableSongs.filter((song) => !keptSongIds.includes(song.id));

  return (
    <section className="flex flex-col gap-3 px-4 low-phone:gap-1 sm:px-9">
      <div className="sticky top-(--below-page-header) z-10 flex flex-col gap-2 bg-paper pt-4 low-phone:gap-1 low-phone:pt-1 low-phone-with-strip:gap-0 low-phone-with-strip:pt-0 lg:-mt-4">
        <header className="flex items-baseline justify-between">
          <h2 className="text-body text-ink m-0">{t('voting.closeTitle')}</h2>
          <span className="text-meta tabular-nums text-ink-soft">
            {keptSongIds.length} / {targetSongCount}
          </span>
        </header>
        {firstChange === undefined ? null : (
          <p className="m-0 text-meta text-danger low-phone-with-strip:leading-tight" role="status">
            <RecordName name={changeSentence} namesInSentence={[firstChange.title]} />
          </p>
        )}
        {isOverTarget ? (
          <p
            className="text-meta text-ink-soft m-0 low-phone-with-strip:leading-tight"
            role="status"
          >
            {t('voting.closeOverTarget')}
          </p>
        ) : null}
        <SectionTabs
          label={t('voting.closeTitle')}
          tabs={[
            {
              value: 'kept',
              label: t('voting.closeKept', { count: keptSongIds.length }),
              icon: 'check',
            },
            {
              value: 'left-out',
              label: t('voting.closeLeftOut', { count: leftOutSongs.length }),
              icon: 'close',
            },
          ]}
          value={shownPart}
          onChange={setShownPart}
        />
      </div>
      {
        {
          kept: (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
              <SortableContext items={keptSongIds} strategy={verticalListSortingStrategy}>
                <ol className="list-none p-0 m-0 flex flex-col gap-2 low-phone:gap-1">
                  {keptSongIds.map((songId, position) => (
                    <VoteProposalRow
                      key={songId}
                      songId={songId}
                      title={findKnown(songsById, songId)?.title ?? ''}
                      points={tallies.find((tally) => tally.songId === songId)?.points ?? 0}
                      position={position}
                      isFirst={position === 0}
                      isLast={position === keptSongIds.length - 1}
                      onMoveUp={() => move(position, position - 1)}
                      onMoveDown={() => move(position, position + 1)}
                      onRemove={() =>
                        setKeptSongIds(keptSongIds.filter((candidate) => candidate !== songId))
                      }
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          ),
          'left-out': (
            <ul className="list-none p-0 m-0 flex flex-col gap-2">
              {leftOutSongs.map((song) => (
                <li
                  key={song.id}
                  className="flex items-center gap-2 rounded-lg border border-dashed border-rule px-3 py-2"
                >
                  <RecordName name={song.title} className="flex-1 text-ink-soft" />
                  <IconButton
                    icon="plus"
                    label={t('voting.addToProposal')}
                    onClick={() => setKeptSongIds([...keptSongIds, song.id])}
                  />
                </li>
              ))}
            </ul>
          ),
        }[shownPart]
      }
      <BottomActions>
        <Button icon="close" type="button" variant="quiet" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button
          icon="check"
          type="button"
          variant="primary"
          className="flex-1"
          disabled={keptSongIds.length === 0 || isClosing}
          onClick={() => onClose({ songIds: keptSongIds, itemsSeen })}
        >
          {t('voting.closeSubmit')}
        </Button>
      </BottomActions>
    </section>
  );
}
