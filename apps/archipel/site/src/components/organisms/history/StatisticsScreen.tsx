import { RESOURCES } from '@domain/board/board.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { AwardIcon } from '@site/components/molecules/AwardIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { DiceHistogram } from '@site/components/atoms/history/DiceHistogram';
import { PointsOverTimeChart } from '@site/components/atoms/history/PointsOverTimeChart';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SeatCountsTable } from '@site/components/molecules/history/SeatCountsTable';
import { SegmentedTabs } from '@site/components/atoms/history/SegmentedTabs';
import { countMinutes } from '@site/lib/history/history-format.utils';
import { type NamedSeat, useSeatName } from '@site/lib/player-name.hook';
import { AWARD_KEY, RESOURCE_KEY } from '@site/lib/history/history-keys.core';
import { type StatisticsAnswer, useGameStatistics } from '@site/lib/history/history.queries';
import { Clock, Dices, Repeat } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  listExchangeRows,
  listPointsSeries,
  listReceivedRows,
  type StatisticsTab,
} from './statistics-view.core';

interface StatisticsScreenProps {
  readonly code: string;
  readonly onBack: () => void;
}

const ICON_SIZE = 18;

const EXCHANGE_LEGEND = [
  ['marker.blocker', 'stats.lostToBlocker'],
  ['action.discard', 'stats.lostToDiscard'],
  ['action.confirm-trade', 'stats.tradesWithPlayers'],
  ['action.trade-with-bank', 'stats.tradesWithBank'],
] as const;

function AwardLine({
  answer,
  award,
}: {
  readonly answer: StatisticsAnswer;
  readonly award: 'longest-road' | 'largest-army';
}) {
  const { t } = useTranslation('history');
  const holder =
    award === 'longest-road' ? answer.statistics.longestRoad : answer.statistics.largestArmy;
  const seat =
    holder === null ? undefined : answer.seats.find((candidate) => candidate.seat === holder.seat);
  return (
    <li className="flex min-h-11 short:min-h-9 items-center gap-2">
      <AwardIcon concept={`award.${award}`} colour={seat?.colour ?? null} size={22} />
      <span className="flex-1">{t(AWARD_KEY[award])}</span>
      {holder === null || seat === undefined ? (
        <span className="text-ink-soft">{t('stats.award.none')}</span>
      ) : (
        <span className="flex items-center gap-1.5">
          <SeatDisc
            nickname={seat.nickname}
            colour={seat.colour}
            isBot={seat.kind === 'bot'}
            size="small"
          />
          {t('stats.award.size', { count: holder.size })}
        </span>
      )}
    </li>
  );
}

function StatisticsBody({
  answer,
  tab,
}: {
  readonly answer: StatisticsAnswer;
  readonly tab: StatisticsTab;
}) {
  const { t } = useTranslation('history');
  const nameSeat = useSeatName();
  const withName = <TSeat extends NamedSeat>(seat: TSeat) => ({ ...seat, name: nameSeat(seat) });
  const { statistics } = answer;
  if (tab === 'dice') {
    return (
      <>
        <TableCard>
          <DiceHistogram bars={statistics.dice} rollCount={statistics.rollCount} />
        </TableCard>
        <h2 className="text-ink-soft text-label short:leading-4 with-offer:short:sr-only">
          {t('stats.received')}
        </h2>
        <TableCard>
          <SeatCountsTable
            caption={t('stats.received')}
            columns={RESOURCES.map((resource) => ({
              key: resource,
              label: t(RESOURCE_KEY[resource]),
              icon: <GameIcon concept={`resource.${resource}`} size={ICON_SIZE} />,
            }))}
            rows={listReceivedRows(answer.seats, statistics.tallies).map(withName)}
          />
        </TableCard>
      </>
    );
  }
  if (tab === 'cards') {
    return (
      <>
        <h2 className="text-ink-soft text-label short:leading-4 with-offer:short:sr-only">
          {t('stats.exchanges')}
        </h2>
        <TableCard>
          <SeatCountsTable
            caption={t('stats.exchanges')}
            columns={[
              {
                key: 'blocker',
                label: t('stats.lostToBlocker'),
                icon: <GameIcon concept="marker.blocker" size={ICON_SIZE} />,
              },
              {
                key: 'discard',
                label: t('stats.lostToDiscard'),
                icon: <GameIcon concept="action.discard" size={ICON_SIZE} />,
              },
              {
                key: 'players',
                label: t('stats.tradesWithPlayers'),
                icon: <GameIcon concept="action.confirm-trade" size={ICON_SIZE} />,
              },
              {
                key: 'bank',
                label: t('stats.tradesWithBank'),
                icon: <GameIcon concept="action.trade-with-bank" size={ICON_SIZE} />,
              },
            ]}
            rows={listExchangeRows(answer.seats, statistics.tallies).map(withName)}
          />
          <ul className="text-ink-soft grid grid-cols-2 gap-x-3 gap-y-1 text-xs" aria-hidden="true">
            {EXCHANGE_LEGEND.map(([concept, key]) => (
              <li key={key} className="flex items-center gap-1">
                <GameIcon concept={concept} size={14} />
                {t(key)}
              </li>
            ))}
          </ul>
        </TableCard>
        <h2 className="text-ink-soft text-label short:leading-4 with-offer:short:sr-only">
          {t('stats.awards')}
        </h2>
        <TableCard>
          <ul className="flex flex-col">
            <AwardLine answer={answer} award="longest-road" />
            <AwardLine answer={answer} award="largest-army" />
          </ul>
        </TableCard>
      </>
    );
  }
  return (
    <>
      <TableCard>
        <p className="flex justify-between text-base">
          <span>{t('stats.turns', { count: statistics.turnCount })}</span>
          <span>{t('stats.minutes', { count: countMinutes(statistics.durationSeconds) })}</span>
        </p>
        <PointsOverTimeChart
          lines={listPointsSeries(answer.seats, statistics.pointsOverTime).map(withName)}
          pointTarget={Math.max(...statistics.finalPoints, 1)}
        />
      </TableCard>
    </>
  );
}

// @FollowsBlueprint organism-query-owning
export function StatisticsScreen({ code, onBack }: StatisticsScreenProps) {
  const { t } = useTranslation('history');
  const statistics = useGameStatistics(code);
  const [tab, setTab] = useState<StatisticsTab>('dice');
  return (
    <PageShell isScrollable canTighten>
      <ScreenHeader title={t('stats.title')} backLabel={t('back')} onBack={onBack} />
      <SegmentedTabs
        label={t('stats.tabs')}
        selected={tab}
        onSelect={setTab}
        choices={[
          {
            value: 'dice',
            label: t('stats.tab.dice'),
            icon: <Dices aria-hidden="true" className="size-4" />,
          },
          {
            value: 'cards',
            label: t('stats.tab.cards'),
            icon: <Repeat aria-hidden="true" className="size-4" />,
          },
          {
            value: 'time',
            label: t('stats.tab.time'),
            icon: <Clock aria-hidden="true" className="size-4" />,
          },
        ]}
      />
      {statistics.data === undefined ? null : <StatisticsBody answer={statistics.data} tab={tab} />}
      {statistics.isPending ? (
        <p className="text-ink-soft py-8 text-center" aria-busy="true">
          {t('loading')}
        </p>
      ) : null}
      {statistics.isLoadingError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('stats.failed')}</p>
          <TableButton tone="paper" size="bar" onPress={() => void statistics.refetch()}>
            {t('retry')}
          </TableButton>
        </div>
      ) : null}
    </PageShell>
  );
}
