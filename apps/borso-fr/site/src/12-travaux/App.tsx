import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LABOURS_PANEL_ID, LaboursTabs } from '../components/atoms/LaboursTabs';
import { FeaturedMonth } from '../components/organisms/FeaturedMonth';
import { LaboursHero } from '../components/organisms/LaboursHero';
import { LaboursMasthead } from '../components/organisms/LaboursMasthead';
import { MonthFilmstrip } from '../components/organisms/MonthFilmstrip';
import {
  listAvailableYears,
  selectCurrentMonthNumber,
  selectDefaultMonthNumber,
  selectDefaultYear,
  selectEdition,
  selectFeaturedMonth,
} from '../labours/labours.core';
import { LABOURS } from '../labours/labours';

type LaboursSection = 'month' | 'year';

const LABOURS_SECTIONS = ['month', 'year'] as const satisfies readonly LaboursSection[];

const TAB_LABEL_KEY = {
  month: 'twelve-labours.tabs.month',
  year: 'twelve-labours.tabs.year',
} as const satisfies Record<LaboursSection, string>;

const TODAY = new Date();

const AVAILABLE_YEARS = listAvailableYears(LABOURS);

const DEFAULT_YEAR = selectDefaultYear(AVAILABLE_YEARS, TODAY.getFullYear());

export function App() {
  const { t } = useTranslation();
  const [section, setSection] = useState<LaboursSection>('month');
  const isMonthShown = section === 'month';
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [selectedMonthNumber, setSelectedMonthNumber] = useState(() =>
    selectDefaultMonthNumber(DEFAULT_YEAR, TODAY),
  );

  const edition = selectEdition(LABOURS, year);
  const featuredMonth = selectFeaturedMonth(edition, selectedMonthNumber);

  return (
    <div className="flex h-svh min-h-125 w-full flex-col gap-3 max-labours-stack:shorter:gap-2 bg-labours-paper px-5 pt-3 pb-3 max-labours-stack:shorter:pt-2 max-labours-stack:shorter:pb-2 font-labours-sans text-labours-ink labours-stack:gap-5 labours-stack:px-12 labours-stack:pt-6 labours-stack:pb-6">
      <LaboursMasthead
        availableYears={AVAILABLE_YEARS}
        selectedYear={year}
        onYearSelected={(nextYear) => {
          setYear(nextYear);
          setSelectedMonthNumber(selectDefaultMonthNumber(nextYear, TODAY));
        }}
        tabs={
          <LaboursTabs
            tabs={LABOURS_SECTIONS.map((id) => ({ id, label: t(TAB_LABEL_KEY[id]) }))}
            selectedId={section}
            label={t('twelve-labours.tabs.label')}
            onSelect={setSection}
          />
        }
      />
      <div
        id={LABOURS_PANEL_ID}
        role="tabpanel"
        aria-label={t(TAB_LABEL_KEY[section])}
        className="flex min-h-0 flex-1 flex-col gap-3 max-labours-stack:shorter:gap-2 labours-stack:gap-5"
      >
        {isMonthShown ? (
          <>
            <MonthFilmstrip
              edition={edition}
              selectedMonthNumber={selectedMonthNumber}
              currentMonthNumber={selectCurrentMonthNumber(year, TODAY)}
              onMonthSelected={setSelectedMonthNumber}
            />
            <FeaturedMonth key={`${year}-${selectedMonthNumber}`} month={featuredMonth} />
          </>
        ) : (
          <LaboursHero edition={edition} year={year} />
        )}
      </div>
    </div>
  );
}
