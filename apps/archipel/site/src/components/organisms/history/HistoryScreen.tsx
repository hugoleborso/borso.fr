import { PageShell } from '@site/components/atoms/PageShell';
import { TableButton } from '@site/components/atoms/TableButton';
import { HistoryRow } from '@site/components/molecules/history/HistoryRow';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SegmentedTabs } from '@site/components/atoms/history/SegmentedTabs';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { useHistory, type HistoryEntry } from '@site/lib/history/history.queries';
import { FILTER_KEY } from '@site/lib/history/history-keys.core';
import { useMomentLabel, useOpenGameName } from '@site/lib/history/moment-label.hook';
import { Funnel, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type HistoryTab,
  listHistoryRows,
  type ModeFilter,
  selectNextModeFilter,
} from './history-view.core';

interface HistoryScreenProps {
  readonly onBack: () => void;
  readonly onOpenSummary: (code: string) => void;
  readonly onOpenGame: (code: string) => void;
}

// @FollowsBlueprint organism-query-owning
export function HistoryScreen({ onBack, onOpenSummary, onOpenGame }: HistoryScreenProps) {
  const { t } = useTranslation('history');
  const history = useHistory();
  const labelMoment = useMomentLabel();
  const nameOpening = useOpenGameName();
  const [tab, setTab] = useState<HistoryTab>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const isFiltered = mode !== 'all';
  const rows = listHistoryRows(history.data?.pages ?? [], tab, mode);
  const open = (entry: HistoryEntry) => {
    const isFinished = entry.status === 'finished';
    if (isFinished) onOpenSummary(entry.code);
    else onOpenGame(entry.code);
  };
  return (
    <PageShell isScrollable>
      <ScreenHeader
        title={t('title')}
        backLabel={t('back')}
        onBack={onBack}
        aside={
          <TableButton
            tone="paper"
            size={isFiltered ? 'inline' : 'square'}
            label={t('filter.label', { mode: t(FILTER_KEY[mode]) })}
            onPress={() => setMode(selectNextModeFilter(mode))}
          >
            <Funnel aria-hidden="true" className="size-5 shrink-0" />
            {isFiltered ? <span className="text-sm">{t(FILTER_KEY[mode])}</span> : null}
          </TableButton>
        }
      />
      <SegmentedTabs
        label={t('tabs.label')}
        selected={tab}
        onSelect={setTab}
        choices={[
          { value: 'all', label: t('tabs.all') },
          {
            value: 'groups',
            label: t('tabs.groups'),
            icon: <Users aria-hidden="true" className="size-4" />,
          },
          {
            value: 'solo',
            label: t('tabs.solo'),
            icon: <GameIcon concept="marker.bot" size={18} />,
          },
        ]}
      />
      {history.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('failed')}</p>
          <TableButton tone="paper" size="bar" onPress={() => void history.refetch()}>
            {t('retry')}
          </TableButton>
        </div>
      ) : null}
      {history.isSuccess && rows.length === 0 ? (
        <p className="text-ink-soft py-8 text-center text-balance">{t('empty')}</p>
      ) : null}
      <ul className="flex flex-col gap-[5px]" aria-busy={history.isPending}>
        {rows.map((entry) => (
          <HistoryRow
            key={entry.code}
            entry={entry}
            moment={labelMoment(entry.finishedAt ?? entry.startedAt)}
            name={nameOpening(entry.finishedAt ?? entry.startedAt)}
            onOpen={() => open(entry)}
          />
        ))}
      </ul>
      {history.hasNextPage ? (
        <TableButton
          tone="paper"
          size="bar"
          isBusy={history.isFetchingNextPage}
          onPress={() => void history.fetchNextPage()}
        >
          {t('more')}
        </TableButton>
      ) : null}
    </PageShell>
  );
}
