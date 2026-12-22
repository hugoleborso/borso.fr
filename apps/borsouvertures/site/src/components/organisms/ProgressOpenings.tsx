import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ProgressSearch } from '@/components/atoms/ProgressSearch';
import { Select } from '@/components/atoms/Select';
import { ProgressFigure } from '@/components/atoms/ProgressFigure';
import { ProgressOpeningRow } from '@/components/molecules/ProgressOpeningRow';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { openScreen } from '@/navigation/navigation.store';
import type { TimeClassView } from '@/ratings/opening-performance.core';
import { type OpeningProgressRow, selectSearchedRows } from '@/ratings/opening-progress.core';
import { useOpeningProgress } from '@/ratings/opening-progress.hook';
import {
  selectTimeClassView,
  LABEL_KEY_BY_TIME_CLASS_VIEW,
  readPerformance,
  readStanding,
  TIME_CLASS_VIEWS,
} from '@/ratings/progress-wording.core';

const ROWS_SHOWN_FIRST = 5;

function NoGames() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 pb-3">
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

const NO_GAMES_BY_HAVING_GAMES: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: NoGames,
};

interface OpeningListProps {
  rows: readonly OpeningProgressRow[];
}

function OpeningList({ rows }: OpeningListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [countShown, setCountShown] = useState(ROWS_SHOWN_FIRST);
  const namedRows = rows.map((row) => ({
    row,
    name: row.openingName ?? t('progress.openings.other'),
  }));
  const shownRows = selectSearchedRows(namedRows, search, countShown);
  const canShowMore = search.trim() === '' && rows.length > countShown;
  return (
    <>
      <ProgressSearch label={t('progress.openings.search')} value={search} onSearch={setSearch} />
      <Card>
        <ul className="flex flex-col">
          {shownRows.map(({ row, name }) => (
            <ProgressOpeningRow key={row.openingId} name={name} row={row} />
          ))}
        </ul>
        {shownRows.length === 0 ? (
          <p className="py-3">{t('progress.openings.nothing-found')}</p>
        ) : null}
      </Card>
      {canShowMore ? (
        <Button
          label={t('progress.openings.show-all', { count: rows.length })}
          onActivate={() => setCountShown(rows.length)}
        />
      ) : null}
    </>
  );
}

// @FollowsBlueprint organism-table-dispatch
export function ProgressOpenings({ hasGames }: { hasGames: boolean }) {
  const { t } = useTranslation();
  const [view, setView] = useState<TimeClassView>('all');
  const progress = useOpeningProgress(view);
  const NoGamesSlot = NO_GAMES_BY_HAVING_GAMES[`${hasGames}`];
  return (
    <section className="flex flex-col gap-3">
      <DisplayTitle text={t('progress.openings.title')} size="section" />
      <Cadence view={view} onSelect={setView} />
      <Card>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 py-3">
          <ProgressFigure
            label={t('progress.openings.training')}
            reading={readStanding(progress.training)}
          />
          <ProgressFigure
            label={t('progress.openings.games')}
            reading={readPerformance(progress.games)}
          />
          <div className="col-start-2">
            <ProgressFigure
              label={t('progress.openings.recent')}
              reading={readPerformance(progress.recentGames)}
            />
          </div>
        </div>
        <NoGamesSlot />
      </Card>
      <p className="text-sm text-ink-muted">{t('progress.openings.edge-caption')}</p>
      {progress.rows.length === 0 ? null : <OpeningList rows={progress.rows} />}
    </section>
  );
}
