import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { KindDot } from '../atoms/KindDot';
import { GraphListRow } from '../molecules/GraphListRow';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatWeekdayAndDay } from '../../lib/calendar-day.utils';
import { useGraph } from '../../lib/queries/brain.queries';
import { selectVerbPhrase } from './graph-roles.core';
import { projectWeekChanges } from './graph-week.core';
import { selectNodeColorVariable, selectNodeTypeLabelKey } from './knowledge-graph.core';

export interface WeekViewProps {
  readonly today: string;
  readonly onCentre: (pageId: string) => void;
}

function DayLabel({ day }: { readonly day: string }): JSX.Element {
  return (
    <span className="w-14 shrink-0 font-mono text-caption text-ink-muted whitespace-nowrap">
      {formatWeekdayAndDay(day, DISPLAY_LOCALE)}
    </span>
  );
}

function GroupTitle({ children }: { readonly children: string }): JSX.Element {
  return <h3 className="m-0 mt-3 mb-0.5 text-caption font-semibold text-ink-muted">{children}</h3>;
}

// @FollowsBlueprint organism-query-owning
export function WeekView({ today, onCentre }: WeekViewProps): JSX.Element {
  const { t } = useTranslation();
  const graph = useGraph(today);
  if (graph.data === undefined) {
    return <QueryState isPending={graph.isPending} onRetry={() => void graph.refetch()} />;
  }
  const { pages, links } = projectWeekChanges(graph.data, today);
  if (pages.length + links.length === 0) {
    return <p className="m-0 py-4 text-body-sm text-ink-muted">{t('graph.week.empty')}</p>;
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {pages.length === 0 ? null : (
        <section>
          <GroupTitle>{t('graph.week.pages', { count: pages.length })}</GroupTitle>
          <ul className="m-0 p-0 list-none">
            {pages.map(({ day, node }) => (
              <GraphListRow
                key={node.id}
                leading={
                  <>
                    <DayLabel day={day} />
                    <KindDot colorVariable={selectNodeColorVariable(node.type)} />
                  </>
                }
                title={node.title}
                detail={t(selectNodeTypeLabelKey(node.type))}
                onSelect={() => onCentre(node.id)}
              />
            ))}
          </ul>
        </section>
      )}
      {links.length === 0 ? null : (
        <section>
          <GroupTitle>{t('graph.week.links', { count: links.length })}</GroupTitle>
          <ul className="m-0 p-0 list-none">
            {links.map(({ day, edge, sourceTitle, targetTitle }) => (
              <GraphListRow
                key={`${edge.source}-${edge.relation}-${edge.target}`}
                leading={<DayLabel day={day} />}
                title={
                  <>
                    <b className="font-semibold">{sourceTitle}</b>{' '}
                    {selectVerbPhrase(edge.relation, (key) => t(key))}{' '}
                    <b className="font-semibold">{targetTitle}</b>
                  </>
                }
                onSelect={() => onCentre(edge.source)}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
