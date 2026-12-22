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
      className="rounded-control border-(length:--border-skill-tile) border-skill-tile-edge shadow-skill-tile active:shadow-button-pressed overflow-hidden text-left animate-tile-in transition-transform duration-(--motion-press) ease-spring active:scale-(--press-scale) active:translate-y-(--press-shift)"
      style={{ animationDelay: `calc(var(--motion-stagger) / 2 * ${String(order)})` }}
      onClick={onOpen}
    >
      <span className={face.fieldClass}>
        <span className="flex flex-col justify-between h-36 p-3 roomy:h-40 roomy:p-4">
          <Icon name={face.icon} size="large" />
          <span className="flex flex-col">
            <span className="text-sm font-heading font-heavy leading-tight roomy:text-base">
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
