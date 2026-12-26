import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/atoms/Icon';
import type { ProgressNote } from '@/ratings/progress-wording.core';
import type { SkillFace } from './training-skill-face.core';

interface TrainingSkillTileProps {
  face: SkillFace;
  name: string;
  rating: ProgressNote | null;
  order: number;
  onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingSkillTile({ face, name, rating, order, onOpen }: TrainingSkillTileProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="relative grid min-h-26 shorter:min-h-20 rounded-tile shadow-tile overflow-hidden text-left animate-tile-in transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]"
      style={{ animationDelay: `calc(var(--motion-stagger) / 2 * ${String(order)})` }}
      onClick={onOpen}
    >
      <span className={face.fieldClass}>
        <span className="flex flex-col justify-between h-full p-[min(0.625rem,2.67vw)] shorter:py-1.5 shorter:[&_svg]:size-8 roomy:p-4">
          <Icon name={face.icon} size="tile" />
          <span className="flex flex-col-reverse">
            <span className="text-tile-name font-heading font-heavy leading-tight">{name}</span>
            {rating === null ? null : (
              <span className="text-sm leading-tight tabular-nums">
                {t(rating.key, rating.values)}
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
