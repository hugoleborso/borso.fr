import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { ProgressSearch } from '@/components/atoms/ProgressSearch';
import { Select } from '@/components/atoms/Select';
import { ProgressResultsRow } from '@/components/molecules/ProgressResultsRow';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { openScreen } from '@/navigation/navigation.store';
import type { TimeClassView } from '@/ratings/opening-performance.core';
import { type OpeningProgress, selectSearchedRows } from '@/ratings/opening-progress.core';
import { useOpeningProgress } from '@/ratings/opening-progress.hook';
import {
  selectTimeClassView,
  LABEL_KEY_BY_TIME_CLASS_VIEW,
  TIME_CLASS_VIEWS,
} from '@/ratings/progress-wording.core';

const ROWS_SHOWN_FIRST = 5;

function NoGames() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 py-3 sideways:flex-row sideways:items-center sideways:justify-between sideways:[&>button]:shrink-0">
      <p>{t('progress.openings.empty')}</p>
      <Button
        label={t('coach.home.add-games')}
        variant="primary"
        onActivate={() => openScreen({ kind: 'games' })}
      />
    </div>
  );
}

interface CadenceProps {
  view: TimeClassView;
  onSelect: (view: TimeClassView) => void;
}

function Cadence({ view, onSelect }: CadenceProps) {
  const { t } = useTranslation();
  return (
    <Select
      value={view}
      ariaLabel={t('progress.openings.cadence.label')}
      options={TIME_CLASS_VIEWS.map((value) => ({
        value,
        label: t(LABEL_KEY_BY_TIME_CLASS_VIEW[value]),
      }))}
      onSelect={(value) => {
        onSelect(selectTimeClassView(value));
      }}
    />
  );
}

function NoGamesInView() {
  const { t } = useTranslation();
  return <p className="py-3">{t('progress.openings.no-game')}</p>;
}

const NOTHING_BY_HAVING_GAMES: ComponentByFlag<Record<string, never>> = {
  true: NoGamesInView,
  false: NoGames,
};

interface OpeningListProps {
  progress: OpeningProgress;
  hasGames: boolean;
}

function OpeningList({ progress, hasGames }: OpeningListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [countShown, setCountShown] = useState(ROWS_SHOWN_FIRST);
  const { rows, games, recentGames } = progress;
  const namedRows = rows.map((row) => ({
    row,
    name: row.openingName ?? t('progress.openings.other'),
  }));
  const shownRows = selectSearchedRows(namedRows, search, countShown);
  const isNothingFound = shownRows.length === 0;
  const canShowMore = search.trim() === '' && rows.length > countShown;
  if (rows.length === 0) {
    const Nothing = NOTHING_BY_HAVING_GAMES[`${hasGames}`];
    return (
      <Card>
        <Nothing />
      </Card>
    );
  }
  return (
    <>
      <ProgressSearch label={t('progress.openings.search')} value={search} onSearch={setSearch} />
      <Card>
        <ul className="flex flex-col">
          <ProgressResultsRow name={t('progress.openings.all')} results={games} />
          <ProgressResultsRow name={t('progress.openings.recent')} results={recentGames} />
          {shownRows.map(({ row, name }) => (
            <ProgressResultsRow key={row.openingId} name={name} results={row.results} />
          ))}
          {isNothingFound ? (
            <li className="py-3 short:py-2">{t('progress.openings.nothing-found')}</li>
          ) : null}
        </ul>
      </Card>
      {canShowMore ? (
        <div className="grid pt-3">
          <Button
            label={t('progress.openings.show-all', { count: rows.length })}
            onActivate={() => setCountShown(rows.length)}
          />
        </div>
      ) : null}
    </>
  );
}

// @FollowsBlueprint organism-table-dispatch
export function ProgressOpenings({ hasGames }: { hasGames: boolean }) {
  const [view, setView] = useState<TimeClassView>('all');
  const progress = useOpeningProgress(view);
  return (
    <section className="flex flex-col gap-3 short:gap-2">
      <Cadence view={view} onSelect={setView} />
      <OpeningList progress={progress} hasGames={hasGames} />
    </section>
  );
}
