/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { useBoardData } from '../../lib/board-data/board-data.hook';
import { BoardGrid } from '../atoms/BoardGrid';
import { PageHeader } from '../molecules/PageHeader';
import type { BoardVersion, OpenedBoard } from './board-faces.core';
import { BoardTile } from './BoardTile';
import { LoadFailure } from './LoadFailure';
import { VersionSwitch } from './VersionSwitch';

interface BoardViewProps {
  readonly board: OpenedBoard;
  readonly now: string;
  readonly enlargedId: string | null;
  readonly onVersionChange: (version: BoardVersion) => void;
  readonly onEnlarge: (componentId: string) => void;
  readonly onReduce: () => void;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function BoardView({
  board,
  now,
  enlargedId,
  onVersionChange,
  onEnlarge,
  onReduce,
  onBack,
}: BoardViewProps) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useBoardData(now);
  const { content, version, versions, authorPseudo } = board;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
    </div>
  );
}
