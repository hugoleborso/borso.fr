/** @Feature boards */

import type { CompetitionPhase } from '@domain/competition.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoards } from '../../lib/queries/boards.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { BoardRow } from '../molecules/BoardRow';
import { EmptyState } from '../molecules/EmptyState';
import { Sheet } from '../molecules/Sheet';
import { listBoardEntries } from './board-list.core';
import { CreateBoardForm } from './CreateBoardForm';
import { LoadFailure } from './LoadFailure';

interface BoardListProps {
  readonly phase: CompetitionPhase;
  readonly onOpen: (boardId: string) => void;
}

// @FollowsBlueprint organism-query-owning
export function BoardList({ phase, onOpen }: BoardListProps) {
  const { t } = useTranslation();
  const boards = useBoards();
  const [isCreating, setIsCreating] = useState(false);

  if (boards.data === undefined) {
    return boards.isError ? <LoadFailure onRetry={() => void boards.refetch()} /> : null;
  }

  const listedBoards = listBoardEntries(boards.data.boards);
  const canCreate = phase !== 'over';
  const isEmpty = listedBoards.length === 0;
  const startCreating = () => {
    setIsCreating(true);
  };

  return (
    <div className="surface-cream contents">
      {isEmpty ? (
        <EmptyState icon="boards" title={t('boards.empty')}>
          {canCreate ? (
            <Button onClick={startCreating}>
              <Icon name="add" strokeWidth={3} />
              {t('boards.create')}
            </Button>
          ) : null}
        </EmptyState>
      ) : (
        <ul className="bg-paper">
          {canCreate ? (
            <ListRow
              leading={
                <span className="flex w-11 shrink-0 justify-center text-brick lg:w-21">
                  <Icon name="add" className="size-8" strokeWidth={3} />
                </span>
              }
              title={t('boards.create')}
              onOpen={startCreating}
            />
          ) : null}
          {listedBoards.map(({ id, ...board }) => (
            <BoardRow
              key={id}
              {...board}
              onOpen={() => {
                onOpen(id);
              }}
            />
          ))}
        </ul>
      )}
      {isCreating ? (
        <Sheet
          title={t('boards.new')}
          onClose={() => {
            setIsCreating(false);
          }}
        >
          <CreateBoardForm
            onCreated={(boardId) => {
              setIsCreating(false);
              onOpen(boardId);
            }}
          />
        </Sheet>
      ) : null}
    </div>
  );
}
