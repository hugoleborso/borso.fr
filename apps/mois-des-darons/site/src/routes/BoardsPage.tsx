import { useTranslation } from 'react-i18next';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';
import {
  type BoardVersion,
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
import { useBoards } from '../lib/queries/boards.queries';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-list-page
export function BoardsPage({ competition }: ScreenPageProps) {
  const { t } = useTranslation();
  const place = usePlace();
  const { boardId, boardVersion, componentId } = place;
  const boards = useBoards();
  const opened = findOpenedBoard(boards.data?.boards ?? [], boardId, boardVersion);

  if (boardId !== null && boards.data === undefined) {
    return boards.isError ? <LoadFailure onRetry={() => void boards.refetch()} /> : null;
  }
  if (opened !== null) {
    const isComposing = canCompose(opened, competition.phase);
    const shown = {
      board: opened,
      now: competition.now,
      onVersionChange: (version: BoardVersion) => {
        replaceWith({ ...place, boardVersion: getVersionAddressName(version) });
      },
      onBack: () => {
        closeInPlace(openScreen('boards'));
      },
    };
    const openComponent = (openedId: string) => {
      openInPlace({ ...place, componentId: openedId });
    };
    const closeComponent = () => {
      closeInPlace({ ...place, componentId: null });
    };
    return (
      <PageBody>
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
            onEnlarge={openComponent}
            onReduce={closeComponent}
          />
        )}
      </PageBody>
    );
  }
  return (
    <PageBody>
      <PageHeader
        title={t('screen.boards')}
        onBack={() => {
          closeInPlace(openScreen('standings'));
        }}
      />
      <BoardList
        phase={competition.phase}
        onOpen={(openedId) => {
          openInPlace({ ...openScreen('boards'), boardId: openedId });
        }}
      />
    </PageBody>
  );
}
