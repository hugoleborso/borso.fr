import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandWordmark } from '../atoms/BrandWordmark';
import { YearButton } from '../atoms/YearButton';

interface LaboursMastheadProps {
  availableYears: readonly number[];
  selectedYear: number;
  onYearSelected: (year: number) => void;
  tabs: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function LaboursMasthead({
  availableYears,
  selectedYear,
  onYearSelected,
  tabs,
}: LaboursMastheadProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 max-labours-stack:shorter:gap-2">
      <div className="flex items-center justify-between border-b border-labours-rule pb-2.5 max-labours-stack:shorter:pb-2">
        <BrandWordmark />
        <div className="flex">
          {availableYears.map((candidateYear) => (
            <YearButton
              key={candidateYear}
              year={candidateYear}
              isSelected={candidateYear === selectedYear}
              onSelect={onYearSelected}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="m-0 font-labours-serif text-[28px] leading-[0.95] font-normal tracking-[-0.03em] text-labours-ink italic labours-stack:text-[56px]">
          {t('twelve-labours.title.first-line')} {t('twelve-labours.title.second-line')}
          <span className="text-labours-accent not-italic">.</span>
        </h1>
        {tabs}
      </div>
    </div>
  );
}
