/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { useBoardData } from '../../lib/board-data/board-data.hook';
import { composeCourseKey } from '../../lib/board-data/board-slider.core';
import type { Board } from '../../lib/queries/boards.queries';
import { BoardGrid } from '../atoms/BoardGrid';
import { FailureNote } from '../atoms/FailureNote';
import { PageHeader } from '../molecules/PageHeader';
import type { BoardVersion, OpenedBoard } from './board-faces.core';
import { BoardDecision } from './BoardDecision';
import { BoardTile } from './BoardTile';
import { LoadFailure } from './LoadFailure';
import { VersionSwitch } from './VersionSwitch';

interface BoardViewProps {
  readonly board: OpenedBoard;
  readonly now: string;
  readonly enlargedId: string | null;
  readonly versionToDecide: string | null;
  readonly decisionFailure: unknown;
  readonly onVersionChange: (version: BoardVersion) => void;
  readonly onEnlarge: (componentId: string) => void;
  readonly onReduce: () => void;
  readonly onDecisionFailure: (failure: unknown) => void;
  readonly onDecided: (board: Board | null) => void;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function BoardView({
  board,
  now,
  enlargedId,
  versionToDecide,
  decisionFailure,
  onVersionChange,
  onEnlarge,
  onReduce,
  onDecisionFailure,
  onDecided,
  onBack,
}: BoardViewProps) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useBoardData(now);
  const { content, version, versions, authorPseudo } = board;

  return (
    <div data-open-board className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title={content.name === '' ? t('boards.unnamed') : content.name}
        author={authorPseudo}
        onBack={onBack}
      />
      <VersionSwitch version={version} versions={versions} onChange={onVersionChange} />
      {isError ? <LoadFailure onRetry={refetch} /> : null}
      {data === undefined ? null : (
        <BoardGrid
          key={version}
          tiles={content.components.map((component) => ({
            id: component.id,
            cells: component.cells,
            content: (
              <BoardTile
                key={composeCourseKey(component)}
                component={component}
                data={data}
                isEnlarged={component.id === enlargedId}
                onEnlarge={() => {
                  onEnlarge(component.id);
                }}
                onReduce={onReduce}
              />
            ),
          }))}
        />
      )}
      {decisionFailure === null ? null : (
        <div className="shrink-0 px-5 pb-2.5 lg:px-0 lg:pt-2.5 lg:pb-0 lg:text-right">
          <FailureNote failure={decisionFailure} />
        </div>
      )}
      {versionToDecide === null ? null : (
        <BoardDecision
          boardId={board.id}
          versionId={versionToDecide}
          onFailure={onDecisionFailure}
          onDecided={onDecided}
        />
      )}
    </div>
  );
}
