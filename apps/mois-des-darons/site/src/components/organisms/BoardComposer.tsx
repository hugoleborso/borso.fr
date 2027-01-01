/** @Feature boards */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoardData } from '../../lib/board-data/board-data.hook';
import { useProposeBoard, useUnsavedDraft } from '../../lib/queries/boards.queries';
import { useIsWideBoard } from '../../lib/wide-board.hook';
import { BoardGrid } from '../atoms/BoardGrid';
import { FreeCell } from '../molecules/FreeCell';
import { NameHeader } from '../molecules/NameHeader';
import { SaveFailure } from '../molecules/SaveFailure';
import { Sheet } from '../molecules/Sheet';
import { canDeleteBoard, selectProposalStep } from './board-actions.core';
import {
  changeDraft,
  countFreeCells,
  type DraftEvent,
  listFreeCellIds,
  openDraft,
} from './board-draft.core';
import type { BoardVersion, OpenedBoard } from './board-faces.core';
import { findMove, type MoveStep, selectColumnCount } from './board-moves.core';
import { ComponentEditor } from './ComponentEditor';
import { ComposedTile } from './ComposedTile';
import { DeleteBoardButton } from './DeleteBoardButton';
import { selectSaveDelay } from './draft-saving.core';
import { useDraftSaving } from './draft-saving.hook';
import { KindChoice } from './KindChoice';
import { LoadFailure } from './LoadFailure';
import { ProposeBoardButton } from './ProposeBoardButton';
import { VersionSwitch } from './VersionSwitch';

interface BoardComposerProps {
  readonly board: OpenedBoard;
  readonly now: string;
  readonly editedId: string | null;
  readonly onVersionChange: (version: BoardVersion) => void;
  readonly onEdit: (componentId: string) => void;
  readonly onEdited: () => void;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function BoardComposer({
  board,
  now,
  editedId,
  onVersionChange,
  onEdit,
  onEdited,
  onBack,
}: BoardComposerProps) {
  const { t } = useTranslation();
  const { id: boardId, content: storedContent, version, versions } = board;
  const { data, isError, refetch } = useBoardData(now);
  const unsaved = useUnsavedDraft(boardId);
  const { save, saveWaiting, saveOnceGone } = useDraftSaving(boardId);
  const proposal = useProposeBoard(boardId);
  const [draft, setDraft] = useState(() => openDraft(unsaved?.content ?? storedContent));
  const [isAdding, setIsAdding] = useState(false);
  const columns = selectColumnCount(useIsWideBoard());
  const { content } = draft;
  const freeCells = countFreeCells(content);
  const edited = content.components.find(({ id }) => id === editedId);

  const change = (event: DraftEvent): void => {
    const changed = changeDraft(draft, event);
    setDraft(changed);
    save(changed.content, selectSaveDelay(event));
  };
  const prepareMove = (id: string, step: MoveStep): (() => void) | null => {
    if (findMove(content.components, id, step, columns) === null) return null;
    return () => {
      change({ type: 'move', id, step, columns });
    };
  };
  const isProposalUnsent = unsaved?.request === 'propose';
  const propose = (): void => {
    saveWaiting();
    proposal.mutate(content, {
      onSuccess: () => {
        onVersionChange('waiting');
      },
    });
  };
  const saveFailure = (
    <SaveFailure
      failure={unsaved?.failure ?? null}
      onRetry={() => {
        if (isProposalUnsent) propose();
        else save(content, null);
      }}
    />
  );

  return (
    <div data-open-board ref={saveOnceGone} className="flex min-h-0 flex-1 flex-col">
      {edited === undefined || data === undefined ? (
        <>
          <NameHeader
            label={t('boards.name')}
            value={content.name}
            placeholder={t('boards.name')}
            maxLength={INPUT_BOUNDS.boardNameLength.maximum}
            onType={(name) => {
              change({ type: 'rename', name });
            }}
            onBack={onBack}
          >
            <DeleteBoardButton
              boardId={boardId}
              canDelete={canDeleteBoard(board)}
              onConfirm={saveWaiting}
              onDeleted={onBack}
            />
            <ProposeBoardButton
              step={selectProposalStep(content, board)}
              isPending={proposal.isPending}
              onPropose={propose}
            />
          </NameHeader>
          <div className={unsaved === null ? undefined : 'sideways:hidden'}>
            <VersionSwitch version={version} versions={versions} onChange={onVersionChange} />
          </div>
          {saveFailure}
          {isError ? <LoadFailure onRetry={refetch} /> : null}
          {data === undefined ? null : (
            // eslint-disable-next-line borso/row-waits-for-itself -- the whole board leaves in one proposal, and no tile sends anything
            <div inert={proposal.isPending} className="flex min-h-0 flex-1 flex-col">
              <BoardGrid
                tiles={[
                  ...content.components.map((component) => ({
                    id: component.id,
                    cells: component.cells,
                    content: (
                      <ComposedTile
                        component={component}
                        data={data}
                        onEdit={() => {
                          onEdit(component.id);
                        }}
                        onMoveEarlier={prepareMove(component.id, -1)}
                        onMoveLater={prepareMove(component.id, 1)}
                      />
                    ),
                  })),
                  ...listFreeCellIds(content).map((id) => ({
                    id,
                    cells: 1 as const,
                    content: (
                      <FreeCell
                        label={t('boards.add')}
                        onAdd={() => {
                          setIsAdding(true);
                        }}
                      />
                    ),
                  })),
                ]}
              />
            </div>
          )}
        </>
      ) : (
        <ComponentEditor
          key={edited.id}
          component={edited}
          data={data}
          room={freeCells + edited.cells}
          saveFailure={saveFailure}
          onChange={(patch) => {
            change({ type: 'change', id: edited.id, patch });
          }}
          onChangeKind={(kind) => {
            change({ type: 'change-kind', id: edited.id, kind });
          }}
          onRemove={() => {
            change({ type: 'remove', id: edited.id });
            onEdited();
          }}
          onBack={onEdited}
        />
      )}
      {isAdding ? (
        <Sheet
          title={t('boards.add')}
          onClose={() => {
            setIsAdding(false);
          }}
        >
          <KindChoice
            picked={null}
            room={freeCells}
            onPick={(kind) => {
              const id = crypto.randomUUID();
              change({ type: 'add', id, kind });
              setIsAdding(false);
              onEdit(id);
            }}
          />
        </Sheet>
      ) : null}
    </div>
  );
}
