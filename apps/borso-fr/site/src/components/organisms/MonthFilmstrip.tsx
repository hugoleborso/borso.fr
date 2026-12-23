import { useTranslation } from 'react-i18next';
import type { Edition } from '../../labours/labours.types';
import { FilmstripCard } from '../molecules/FilmstripCard';

interface MonthFilmstripProps {
  edition: Edition;
  selectedMonthNumber: number;
  currentMonthNumber: number | null;
  onMonthSelected: (monthNumber: number) => void;
}

// @FollowsBlueprint organism-presentational
export function MonthFilmstrip({
  edition,
  selectedMonthNumber,
  currentMonthNumber,
  onMonthSelected,
}: MonthFilmstripProps) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="mb-2 font-labours-sans text-[11px] font-semibold tracking-[0.22em] text-labours-ink uppercase">
        {t('twelve-labours.filmstrip.heading')}
      </div>
      <div className="grid grid-cols-4 gap-1 labours-stack:grid-cols-12">
        {edition.months.map((month) => (
          <FilmstripCard
            key={month.monthNumber}
            month={month}
            isActive={selectedMonthNumber === month.monthNumber}
            isCurrentMonth={currentMonthNumber === month.monthNumber}
            onSelect={() => {
              onMonthSelected(month.monthNumber);
            }}
          />
        ))}
      </div>
    </div>
  );
}
