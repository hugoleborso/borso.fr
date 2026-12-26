import { useTranslation } from 'react-i18next';
import { type GradeCount, isGradeCountShown } from '@/games/game-grades.core';
import { type BlunderView, findBlunderPosition } from '@/games/game-page.core';
import { selectLocalizedText } from '@/training/training-view.core';
import { GradeCounts } from './GradeCounts';
import { StepRow } from './StepRow';

interface GameBlundersProps {
  counts: readonly GradeCount[];
  onShow: (position: number) => void;
  blunders: readonly BlunderView[];
  position: number;
}

// @FollowsBlueprint molecule-presentational
export function GameBlunders({ blunders, counts, position, onShow }: GameBlundersProps) {
  const { t, i18n } = useTranslation();
  const shownBlunder = blunders.find(({ ply }) => ply === position);
  const previousPosition = findBlunderPosition(blunders, position, 'previous');
  const isCounting = isGradeCountShown(shownBlunder, counts);
  const nextPosition = findBlunderPosition(blunders, position, 'next');

  if (blunders.length === 0) return <GradeCounts counts={counts} onShow={onShow} />;

  function writeBlunder({ played, better }: BlunderView): string {
    const playedMove = selectLocalizedText(played, i18n.language);
    return better === null
      ? t('games.page.blunder-to-find', { played: playedMove })
      : t('games.page.blunder', {
          played: playedMove,
          better: selectLocalizedText(better.notation, i18n.language),
        });
  }

  return (
    <StepRow
      previous={{
        label: t('games.page.previous-blunder'),
        icon: 'chevrons-left',
        isDisabled: previousPosition === null,
        onActivate: () => onShow(previousPosition ?? position),
      }}
      next={{
        label: t('games.page.next-blunder'),
        icon: 'chevrons-right',
        isDisabled: nextPosition === null,
        onActivate: () => onShow(nextPosition ?? position),
      }}
    >
      {isCounting ? (
        <GradeCounts counts={counts} onShow={onShow} />
      ) : (
        <p role="status" className="font-bold leading-tight text-balance">
          {shownBlunder === undefined
            ? t('games.page.blunder-count', { count: blunders.length })
            : writeBlunder(shownBlunder)}
        </p>
      )}
    </StepRow>
  );
}
