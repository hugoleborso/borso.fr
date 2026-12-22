import { useTranslation } from 'react-i18next';
import type { BlunderView } from '@/games/game-page.core';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { selectLocalizedText } from '@/training/training-view.core';
import { COST_KEY_BY_COST, STANDING_KEY_BY_STANDING } from './game-labels.core';

const ROW_CLASS =
  'flex flex-col gap-0.5 w-full min-h-16 px-3 py-2 rounded-control border-(length:--border-choice) text-left';

const ROW_CLASS_BY_SHOWN: ValueByFlag<string> = {
  true: ROW_CLASS + ' border-primary bg-choice text-on-choice',
  false: ROW_CLASS + ' border-rule bg-choice text-on-choice',
};

interface GameBlunderRowProps {
  blunder: BlunderView;
  isShown: boolean;
  onShow: (ply: number) => void;
}

// @FollowsBlueprint molecule-presentational
export function GameBlunderRow({ blunder, isShown, onShow }: GameBlunderRowProps) {
  const { t, i18n } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={isShown}
      className={ROW_CLASS_BY_SHOWN[`${isShown}`]}
      onClick={() => onShow(blunder.ply)}
    >
      <span className="flex flex-wrap items-baseline gap-x-3 font-bold">
        <span className="line-through decoration-2 decoration-verdict-wrong">
          {selectLocalizedText(blunder.played, i18n.language)}
        </span>
        <span>
          {t('games.page.better', { move: selectLocalizedText(blunder.better, i18n.language) })}
        </span>
      </span>
      <span className="leading-snug">{t(COST_KEY_BY_COST[blunder.cost])}</span>
      <span className="text-sm opacity-70">{t(STANDING_KEY_BY_STANDING[blunder.standing])}</span>
    </button>
  );
}
