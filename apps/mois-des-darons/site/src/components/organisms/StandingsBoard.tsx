/** @Feature standings */

import type { CompetitionPhase } from '@domain/competition.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { SignedInMember } from '../../lib/queries/account.queries';
import type { Standings } from '../../lib/queries/standings.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PageBody } from '../atoms/PageBody';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { EmptyState } from '../molecules/EmptyState';
import { BoardList } from './BoardList';
import { DayCalendar } from './DayCalendar';
import { OwnScore } from './OwnScore';
import { RaceChart } from './RaceChart';
import { RankingList } from './RankingList';
import { RecordsList } from './RecordsList';
import {
  selectPanelBesideRanking,
  selectViewLabelKey,
  STANDINGS_PANELS,
  STANDINGS_VIEWS,
  type StandingsView,
} from './standings-view.core';

interface StandingsBoardProps {
  readonly member: SignedInMember;
  readonly phase: CompetitionPhase;
  readonly standings: Standings;
  readonly view: StandingsView;
  readonly onViewChange: (view: StandingsView) => void;
  readonly onDeclare: () => void;
  readonly onOpenBoard: (boardId: string) => void;
}

// @FollowsBlueprint organism-presentational
export function StandingsBoard({
  member,
  phase,
  standings,
  view,
  onViewChange,
  onDeclare,
  onOpenBoard,
}: StandingsBoardProps) {
  const { t } = useTranslation();
  const { ranking, waiting, days, race, records } = standings;
  const isOver = phase === 'over';
  const isRankingAlone = view === 'ranking';
  const nobodyScored = (
    <EmptyState icon="standings" title={isOver ? t('standings.empty-over') : t('standings.empty')}>
      {isOver ? null : (
        <Button onClick={onDeclare}>
          <Icon name="done" strokeWidth={3} />
          {t('screen.declare')}
        </Button>
      )}
    </EmptyState>
  );
  const hasNobodyScored = ranking.length === 0;
  const panels = {
    days: <DayCalendar days={days} />,
    race: hasNobodyScored ? nobodyScored : <RaceChart race={race} ownMemberId={member.id} />,
    records: hasNobodyScored ? nobodyScored : <RecordsList records={records} />,
    boards: <BoardList phase={phase} onOpen={onOpenBoard} />,
  };
  const panel = selectPanelBesideRanking(view);

  return (
    <PageBody>
      <div className="flex flex-auto flex-col lg:grid lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] lg:gap-8 lg:pt-2">
        <section className={clsx('flex flex-col', isRankingAlone ? 'flex-auto' : null)}>
          <OwnScore member={member} ranking={ranking} phase={phase} />
          <div className="lg:hidden">
            <SegmentedChoice
              variant="tabs"
              legend={t('standings.views')}
              options={STANDINGS_VIEWS.map((value) => ({
                value,
                label: t(selectViewLabelKey(value)),
              }))}
              value={view}
              onChange={onViewChange}
            />
          </div>
          <div className={clsx('flex-auto flex-col lg:flex', isRankingAlone ? 'flex' : 'hidden')}>
            {hasNobodyScored ? nobodyScored : null}
            <RankingList ranking={ranking} waiting={waiting} ownMemberId={member.id} />
          </div>
        </section>
        <section
          className={clsx('flex-auto flex-col lg:flex lg:pt-6', isRankingAlone ? 'hidden' : 'flex')}
        >
          <div className="hidden lg:block">
            <SegmentedChoice
              variant="tabs"
              legend={t('standings.views')}
              options={STANDINGS_PANELS.map((value) => ({
                value,
                label: t(selectViewLabelKey(value)),
              }))}
              value={panel}
              onChange={onViewChange}
            />
          </div>
          <div
            className={clsx(
              'flex flex-auto flex-col bg-paper',
              panel === 'boards' ? 'surface-cream' : null,
            )}
          >
            {panels[panel]}
          </div>
        </section>
      </div>
    </PageBody>
  );
}
