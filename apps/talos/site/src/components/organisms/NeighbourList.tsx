import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { KindDot } from '../atoms/KindDot';
import { GraphListRow } from '../molecules/GraphListRow';
import { joinRoleLine } from './around-drawing.core';
import { groupByRole, type Neighbour } from './around-layout.core';
import { selectNodeColorVariable, selectNodeTypeLabelKey } from './knowledge-graph.core';

export interface NeighbourListProps {
  readonly neighbours: readonly Neighbour[];
  readonly onCentre: (pageId: string) => void;
}

// @FollowsBlueprint organism-presentational
export function NeighbourList({ neighbours, onCentre }: NeighbourListProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {groupByRole(neighbours).map((group) => (
        <section key={group.role}>
          <h3 className="flex justify-between m-0 mt-3 mb-0.5 text-caption font-semibold text-ink-muted">
            <span>{group.role}</span>
            <span>{group.neighbours.length}</span>
          </h3>
          <ul className="m-0 p-0 list-none">
            {group.neighbours.map((neighbour) => (
              <GraphListRow
                key={neighbour.id}
                leading={<KindDot colorVariable={selectNodeColorVariable(neighbour.type)} />}
                title={neighbour.title}
                detail={joinRoleLine(t(selectNodeTypeLabelKey(neighbour.type)), neighbour.dateLine)}
                isMuted={neighbour.isClosed}
                onSelect={() => onCentre(neighbour.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
