import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { PageTitle } from '../atoms/PageTitle';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { AroundView } from './AroundView';
import { buildGraphHref, GRAPH_VIEWS, type GraphView, readGraphAddress } from './graph-views.core';
import { NeglectedView } from './NeglectedView';
import { TopicsView } from './TopicsView';
import { WeekView } from './WeekView';

interface ViewBodyProps {
  readonly today: string;
  readonly focus: string | null;
  readonly onCentre: (pageId: string) => void;
}

const VIEW_LABEL_KEY = {
  around: 'graph.view.around',
  neglected: 'graph.view.neglected',
  topics: 'graph.view.topics',
  week: 'graph.view.week',
} as const;

const VIEW_BODY: Readonly<Record<GraphView, (props: ViewBodyProps) => JSX.Element>> = {
  around: AroundView,
  neglected: NeglectedView,
  topics: TopicsView,
  week: WeekView,
};

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function GraphScreen(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [parameters] = useSearchParams();
  const [today] = useState(() => toIsoDay(new Date()));
  const address = readGraphAddress(parameters);
  const ViewBody = VIEW_BODY[address.view];
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle
        trailing={
          <Link
            to="/brain"
            className="inline-flex items-center gap-1 min-h-11 text-body-sm font-semibold text-bronze no-underline"
          >
            <Icon name="back" size={18} />
            {t('nav.brain')}
          </Link>
        }
      >
        {t('graph.title')}
      </PageTitle>
      <SegmentedFilter
        label={t('graph.view.label')}
        options={GRAPH_VIEWS.map((value) => ({ value, label: t(VIEW_LABEL_KEY[value]) }))}
        selected={address.view}
        onSelected={(view) => void navigate(buildGraphHref(view, address.focus))}
      />
      <div className="flex flex-col min-h-0 flex-1 mt-2">
        <ViewBody
          today={today}
          focus={address.focus}
          onCentre={(pageId) => void navigate(buildGraphHref('around', pageId))}
        />
      </div>
    </div>
  );
}
