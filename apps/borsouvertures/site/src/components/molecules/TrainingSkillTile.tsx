import { Icon } from '@/components/atoms/Icon';
import type { SkillFace } from './training-skill-face.core';

interface TrainingSkillTileProps {
  face: SkillFace;
  name: string;
  rating: number | undefined;
  order: number;
  onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingSkillTile({ face, name, rating, order, onOpen }: TrainingSkillTileProps) {
  return (
    <button
      type="button"
      className="relative rounded-tile border-(length:--border-card) border-outline shadow-tile overflow-hidden text-left animate-tile-in transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]"
      style={{ animationDelay: `calc(var(--motion-stagger) / 2 * ${String(order)})` }}
      onClick={onOpen}
    >
      <span className={face.fieldClass}>
        <span className="flex flex-col justify-between h-34 p-2.5 roomy:h-40 roomy:p-4">
          <Icon name={face.icon} size="tile" />
          <span className="flex flex-col">
            <span className="text-tile-name font-heading font-heavy leading-tight [font-stretch:var(--stretch-heading)]">
              {name}
            </span>
            {rating === undefined ? null : (
              <span className="text-sm leading-tight tabular-nums">{rating}</span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
