import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FailureNote } from '../components/atoms/FailureNote';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';
import { findVersionToDecide } from '../components/organisms/board-actions.core';
import {
  type BoardVersion,
  type OpenedBoard,
  canCompose,
  findOpenedBoard,
  getVersionAddressName,
} from '../components/organisms/board-faces.core';
import { BoardList } from '../components/organisms/BoardList';
import { BoardComposer } from '../components/organisms/BoardComposer';
import { BoardView } from '../components/organisms/BoardView';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { openScreen } from '../lib/navigation.core';
import { closeInPlace, openInPlace, replaceWith, usePlace } from '../lib/navigation.store';
import { type Board, useBoards } from '../lib/queries/boards.queries';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-list-page
export function BoardsPage({ member, competition }: ScreenPageProps) {
  const { t } = useTranslation();
  const place = usePlace();
  const { boardId, boardVersion, componentId } = place;
  const boards = useBoards();
  const [decisionFailure, setDecisionFailure] = useState<unknown>(null);
  const [lastShown, setLastShown] = useState<Pick<OpenedBoard, 'id' | 'version'> | null>(null);
  const isStillOpen = lastShown?.id === boardId;
  const askedVersion = isStillOpen ? getVersionAddressName(lastShown.version) : boardVersion;
  const opened = findOpenedBoard(boards.data?.boards ?? [], boardId, askedVersion);
  const hasMoved = opened?.id !== lastShown?.id || opened?.version !== lastShown?.version;
  if (hasMoved) setLastShown(opened);

  if (boardId !== null && boards.data === undefined) {
    return boards.isError ? <LoadFailure onRetry={() => void boards.refetch()} /> : null;
  }
  const closeBoard = () => {
    setDecisionFailure(null);
    closeInPlace(openScreen('boards'));
  };
  if (opened !== null) {
    const isComposing = canCompose(opened, competition.phase);
    const shown = {
      board: opened,
      now: competition.now,
      onVersionChange: (version: BoardVersion) => {
        setLastShown({ id: opened.id, version });
        replaceWith({ ...place, boardVersion: getVersionAddressName(version) });
      },
      onBack: closeBoard,
    };
    const openComponent = (openedId: string) => {
      openInPlace({ ...place, componentId: openedId });
    };
    const closeComponent = () => {
      closeInPlace({ ...place, componentId: null });
    };
    return (
      <PageBody ground="cream">
        {isComposing ? (
          <BoardComposer
            key={opened.id}
            {...shown}
            editedId={componentId}
            onEdit={openComponent}
            onEdited={closeComponent}
          />
        ) : (
          <BoardView
            {...shown}
            enlargedId={componentId}
            versionToDecide={findVersionToDecide(opened, {
              isAdmin: member.isAdmin,
              phase: competition.phase,
            })}
            decisionFailure={decisionFailure}
            onDecisionFailure={setDecisionFailure}
            onDecided={(board: Board | null) => {
              if (board === null) closeBoard();
              else replaceWith({ ...place, boardVersion: null });
            }}
            onEnlarge={openComponent}
            onReduce={closeComponent}
          />
        )}
      </PageBody>
    );
  }
  return (
    <PageBody ground="cream">
      <PageHeader
        title={t('screen.boards')}
        onBack={() => {
          closeInPlace(openScreen('standings'));
        }}
      />
      {decisionFailure === null ? null : (
        <div className="px-5 pb-4 lg:px-0">
          <FailureNote failure={decisionFailure} />
        </div>
      )}
      <BoardList
        phase={competition.phase}
        onOpen={(openedId) => {
          setDecisionFailure(null);
          openInPlace({ ...openScreen('boards'), boardId: openedId });
        }}
      />
    </PageBody>
  );
}
