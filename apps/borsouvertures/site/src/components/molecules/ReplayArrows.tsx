import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildCallOnceLanded } from '@/lib/board-motion.setup';
import { IconButton } from './IconButton';

interface ReplayArrowsProps {
  previousPosition: number | null;
  nextPosition: number | null;
  isLastMoveLanding: boolean;
  onLanded: () => void;
  onShow: (position: number) => void;
}

// @FollowsBlueprint molecule-local-state
export function ReplayArrows({
  previousPosition,
  nextPosition,
  isLastMoveLanding,
  onLanded,
  onShow,
}: ReplayArrowsProps) {
  const { t } = useTranslation();
  const [callOnceLanded] = useState(() => buildCallOnceLanded(onLanded));
  function showIfAny(position: number | null): void {
    if (position !== null) onShow(position);
  }
  return (
    <div ref={isLastMoveLanding ? callOnceLanded : null} className="flex shrink-0 -my-0.5">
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
