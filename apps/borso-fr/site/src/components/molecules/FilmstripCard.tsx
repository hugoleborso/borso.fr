import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import {
  selectFilmstripCardBorderClassName,
  selectFilmstripCardColors,
  TRANSPARENT,
} from '../../labours/labours-appearance.core';
import { deriveMonthScore, formatMonthNumber, formatScore } from '../../labours/labours.core';
import type { Month } from '../../labours/labours.types';
import { ACCENT } from '../../theme/twelve-labours.theme';
import { ChallengeBarStrip } from '../atoms/ChallengeBarStrip';

const CARD_CLASS_NAME =
  'min-w-0 min-h-11 cursor-pointer appearance-none border px-2 py-1.5 max-labours-stack:shorter:px-0.5 max-labours-stack:shorter:py-1 text-left transition-all duration-150';

const CURRENT_MONTH_DOT_BACKGROUND: Readonly<Record<`${boolean}`, string>> = {
  true: ACCENT,
  false: TRANSPARENT,
};

interface FilmstripCardProps {
  month: Month;
  isActive: boolean;
  isCurrentMonth: boolean;
  onSelect: () => void;
}

// @FollowsBlueprint molecule-presentational
export function FilmstripCard({ month, isActive, isCurrentMonth, onSelect }: FilmstripCardProps) {
  const { t } = useTranslation();
  const score = deriveMonthScore(month);
  const colors = selectFilmstripCardColors(isActive);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx(CARD_CLASS_NAME, selectFilmstripCardBorderClassName(isActive))}
      style={{ background: colors.background, color: colors.color }}
      aria-pressed={isActive}
    >
      <div className="mb-1 flex items-center justify-between font-labours-sans text-[11px] leading-[13px] font-semibold tracking-[0.08em] max-labours-stack:shorter:leading-none max-labours-stack:shorter:tracking-[-0.02em]">
        <span style={{ opacity: colors.secondaryOpacity }}>
          {formatMonthNumber(month.monthNumber)}
        </span>
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: CURRENT_MONTH_DOT_BACKGROUND[`${isCurrentMonth}`] }}
        />
        <span style={{ opacity: colors.secondaryOpacity }}>
          {formatScore(score.completed)}/{score.total}
        </span>
      </div>
      <div
        title={t(month.nameKey)}
        className="mb-1.5 truncate font-labours-serif text-[17px] max-labours-stack:shorter:text-[13px] leading-none tracking-[-0.01em] labours-display:text-[20px]"
      >
        {t(month.nameKey)}
      </div>
      <ChallengeBarStrip challenges={month.challenges} isActive={isActive} />
    </button>
  );
}
