import { useTranslation } from 'react-i18next';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';
import { listBoardEntries } from '../components/organisms/board-list.core';
import { BoardList } from '../components/organisms/BoardList';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { openScreen } from '../lib/navigation.core';
import { closeInPlace, openInPlace, usePlace } from '../lib/navigation.store';
import { useBoards } from '../lib/queries/boards.queries';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-list-page
export function BoardsPage({ competition }: ScreenPageProps) {
  const { t } = useTranslation();
  const { boardId } = usePlace();
  const boards = useBoards();
  const opened = listBoardEntries(boards.data?.boards ?? []).find(({ id }) => id === boardId);

  if (boardId !== null && boards.data === undefined) {
    return boards.isError ? <LoadFailure onRetry={() => void boards.refetch()} /> : null;
  }
  if (opened !== undefined) {
    return (
      <PageBody>
        <PageHeader
          title={opened.name}
          author={opened.authorPseudo}
          onBack={() => {
            closeInPlace(openScreen('boards'));
          }}
        />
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
