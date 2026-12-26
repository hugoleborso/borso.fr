import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ProgressSearch } from '@/components/atoms/ProgressSearch';
import { Select } from '@/components/atoms/Select';
import { ProgressFigure } from '@/components/atoms/ProgressFigure';
import { ProgressOpeningRow } from '@/components/molecules/ProgressOpeningRow';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { openScreen } from '@/navigation/navigation.store';
import type { TimeClassView } from '@/ratings/opening-performance.core';
import { type OpeningProgress, selectSearchedRows } from '@/ratings/opening-progress.core';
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
    <div className="flex flex-col gap-3">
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

function EdgeCaption() {
  const { t } = useTranslation();
  return (
    <p className="text-sm text-ink-muted shorter:leading-none">
      {t('progress.openings.edge-caption')}
    </p>
  );
}

const CAPTION_BY_HAVING_GAMES: ComponentByFlag<Record<string, never>> = {
  true: EdgeCaption,
  false: EmptySlot,
};

const INVITATION_BY_NEED: ComponentByFlag<Record<string, never>> = {
  true: NoGames,
  false: EmptySlot,
};

interface AllOpeningsRowProps {
  progress: OpeningProgress;
  hasGames: boolean;
  isNothingFound: boolean;
}

function AllOpeningsRow({ progress, hasGames, isNothingFound }: AllOpeningsRowProps) {
  const { t } = useTranslation();
  const Caption = CAPTION_BY_HAVING_GAMES[`${hasGames}`];
  const Invitation = INVITATION_BY_NEED[`${!hasGames && !isNothingFound}`];
  return (
    <li className="flex flex-col gap-2 shorter:gap-1 py-3 short:py-2 shorter:py-1 border-b border-rule last:border-b-0">
      <h3 className="font-heading font-heavy leading-tight">{t('progress.openings.all')}</h3>
      <div className="grid grid-cols-2 shorter:grid-cols-[auto_auto_auto] shorter:justify-between gap-x-3 shorter:gap-x-1.5 gap-y-2 shorter:gap-y-1">
        <ProgressFigure
          label={t('progress.openings.training')}
          reading={readStanding(progress.training)}
          notesPlaceWhenShorter="under"
        />
        <ProgressFigure
          label={t('progress.openings.games')}
          reading={readPerformance(progress.games)}
          notesPlaceWhenShorter="under"
        />
        <div className="col-start-2 shorter:col-start-3 shorter:row-start-1">
          <ProgressFigure
            label={t('progress.openings.recent')}
            reading={readPerformance(progress.recentGames)}
            notesPlaceWhenShorter="under"
          />
        </div>
        <div className="col-start-1 row-start-2 shorter:col-span-3">
          <Caption />
        </div>
      </div>
      <Invitation />
    </li>
  );
}

interface OpeningListProps {
  progress: OpeningProgress;
  hasGames: boolean;
}

function OpeningList({ progress, hasGames }: OpeningListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [countShown, setCountShown] = useState(ROWS_SHOWN_FIRST);
  const { rows } = progress;
  const namedRows = rows.map((row) => ({
    row,
    name: row.openingName ?? t('progress.openings.other'),
  }));
  const shownRows = selectSearchedRows(namedRows, search, countShown);
  const hasRows = rows.length > 0;
  const isNothingFound = hasRows && shownRows.length === 0;
  const canShowMore = search.trim() === '' && rows.length > countShown;
  return (
    <>
      {hasRows ? (
        <ProgressSearch label={t('progress.openings.search')} value={search} onSearch={setSearch} />
      ) : null}
      <Card>
        <ul className="flex flex-col">
          <AllOpeningsRow progress={progress} hasGames={hasGames} isNothingFound={isNothingFound} />
          {shownRows.map(({ row, name }) => (
            <ProgressOpeningRow key={row.openingId} name={name} row={row} />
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

const SECTION_CLASS =
  'flex flex-col gap-3 short:gap-2 shorter:min-[22.5rem]:flex-row shorter:min-[22.5rem]:flex-wrap shorter:gap-1.5 shorter:[&>div]:w-full ' +
  'shorter:[&>select]:px-1.5 shorter:[&>select:has(+div)]:grow shorter:[&>input]:px-1.5 shorter:[&>input]:flex-1 shorter:[&>input]:placeholder:tracking-tight';

// @FollowsBlueprint organism-table-dispatch
export function ProgressOpenings({ hasGames }: { hasGames: boolean }) {
  const [view, setView] = useState<TimeClassView>('all');
  const progress = useOpeningProgress(view);
  return (
    <section className={SECTION_CLASS}>
      <Cadence view={view} onSelect={setView} />
      <OpeningList progress={progress} hasGames={hasGames} />
    </section>
  );
}
