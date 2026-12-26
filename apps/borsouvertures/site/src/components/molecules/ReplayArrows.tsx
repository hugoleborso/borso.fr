import { useTranslation } from 'react-i18next';
import { IconButton } from './IconButton';

interface ReplayArrowsProps {
  previousPosition: number | null;
  nextPosition: number | null;
  onShow: (position: number) => void;
}

// @FollowsBlueprint molecule-presentational
export function ReplayArrows({ previousPosition, nextPosition, onShow }: ReplayArrowsProps) {
  const { t } = useTranslation();
  function showIfAny(position: number | null): void {
    if (position !== null) onShow(position);
  }
  return (
    <div className="flex shrink-0 -my-2.5">
      <IconButton
        label={t('games.page.previous')}
        icon="chevron-left"
        isDisabled={previousPosition === null}
        onActivate={() => showIfAny(previousPosition)}
      />
      <IconButton
        label={t('games.page.next')}
        icon="chevron-right"
        isDisabled={nextPosition === null}
        onActivate={() => showIfAny(nextPosition)}
      />
    </div>
  );
}
