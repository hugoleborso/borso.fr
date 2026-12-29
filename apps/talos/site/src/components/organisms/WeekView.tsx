import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { KindDot } from '../atoms/KindDot';
import { ScrollingList } from '../atoms/ScrollingList';
import { ContentTabs } from '../molecules/ContentTabs';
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
    <span className="w-[7ch] shrink-0 font-mono text-caption text-ink-muted whitespace-nowrap">
      {formatWeekdayAndDay(day, DISPLAY_LOCALE)}
    </span>
  );
}

interface WeekListProps {
  readonly children: JSX.Element[];
}

function WeekList({ children }: WeekListProps): JSX.Element {
  const { t } = useTranslation();
  if (children.length === 0) {
    return <p className="m-0 py-4 text-body-sm text-ink-muted">{t('graph.week.empty')}</p>;
  }
  return <ScrollingList>{children}</ScrollingList>;
}

// @FollowsBlueprint organism-query-owning
export function WeekView({ today, onCentre }: WeekViewProps): JSX.Element {
  const { t } = useTranslation();
  const graph = useGraph(today);
  if (graph.data === undefined) {
    return <QueryState isPending={graph.isPending} onRetry={() => void graph.refetch()} />;
  }
  const { pages, links } = projectWeekChanges(graph.data, today);
  return (
    <ContentTabs
      tabs={[
        {
          value: 'pages',
          label: t('graph.week.pages', { count: pages.length }),
          content: (
            <WeekList>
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
            </WeekList>
          ),
        },
        {
          value: 'links',
          label: t('graph.week.links', { count: links.length }),
          content: (
            <WeekList>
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
            </WeekList>
          ),
        },
      ]}
    />
  );
}
