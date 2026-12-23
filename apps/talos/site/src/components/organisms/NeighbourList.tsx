import { Fragment, type JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { KindDot } from '../atoms/KindDot';
import { ListDivider } from '../atoms/ListDivider';
import { ScrollingList } from '../atoms/ScrollingList';
import { GraphListRow } from '../molecules/GraphListRow';
import { joinRoleLine } from './around-label.core';
import { groupByRole, type Neighbour } from './around-layout.core';
import { selectNodeColorVariable, selectNodeTypeLabelKey } from './knowledge-graph.core';

export interface NeighbourListProps {
  readonly neighbours: readonly Neighbour[];
  readonly onCentre: (pageId: string) => void;
}

// @FollowsBlueprint organism-presentational
export function NeighbourList({ neighbours, onCentre }: NeighbourListProps): JSX.Element {
  const { t } = useTranslation();
  if (neighbours.length === 0) return <div className="flex-1" />;
  return (
    <div className="flex flex-col min-h-0 flex-1">
      <Card padding="none" className="flex flex-col min-h-0 overflow-hidden">
        <ScrollingList className="[&>li:not([data-divider])]:px-3">
          {groupByRole(neighbours).map((group) => (
            <Fragment key={group.role}>
              <ListDivider>
                {group.role}
                <span className="font-normal tabular-nums">{group.neighbours.length}</span>
              </ListDivider>
              {group.neighbours.map((neighbour) => (
                <GraphListRow
                  key={neighbour.id}
                  leading={<KindDot colorVariable={selectNodeColorVariable(neighbour.type)} />}
                  title={neighbour.title}
                  detail={joinRoleLine(
                    t(selectNodeTypeLabelKey(neighbour.type)),
                    neighbour.dateLine,
                  )}
                  isMuted={neighbour.isClosed}
                  onSelect={() => onCentre(neighbour.id)}
                />
              ))}
            </Fragment>
          ))}
        </ScrollingList>
      </Card>
    </div>
  );
}
