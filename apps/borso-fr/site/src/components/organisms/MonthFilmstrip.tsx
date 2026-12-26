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
  return (
    <div className="grid grid-cols-4 min-[22.5rem]:max-labours-stack:shorter:grid-cols-6 gap-1 labours-stack:grid-cols-6 xl:grid-cols-12">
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
  );
}
