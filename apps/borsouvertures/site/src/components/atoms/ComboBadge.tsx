import type { ValueByFlag } from '@/lib/componentTable.types';
import type { ComboTier } from '@/training/training-view.core';
import { DISPLAY_CLASS } from './display-styles';

interface ComboBadgeProps {
  combo: number;
  tier: ComboTier;
  isTierNew: boolean;
  word: string;
  label: string;
}

const BADGE_CLASS =
  'inline-flex items-center gap-1.5 shrink-0 h-9.5 px-(--pad-combo) rotate-(--tilt-combo) rounded-combo ' +
  'border-(length:--border-card) border-outline shadow-combo leading-none tabular-nums';

const COUNT_CLASS = DISPLAY_CLASS + ' text-combo';

const CLASS_BY_TIER: Record<ComboTier, string> = {
  none: 'hidden',
  building: BADGE_CLASS + ' bg-combo-building text-on-combo-building',
  warm: BADGE_CLASS + ' bg-combo-warm text-on-combo-warm',
  hot: BADGE_CLASS + ' bg-combo-hot text-on-combo-hot',
  blazing: BADGE_CLASS + ' bg-combo-blazing text-on-combo-blazing',
};

const MOTION_CLASS_BY_TIER_NEW: ValueByFlag<string> = {
  true: 'inline-flex origin-bottom animate-combo-leap',
  false: 'inline-flex origin-bottom animate-combo-pop',
};

// @FollowsBlueprint atom-lookup-variants
export function ComboBadge({ combo, tier, isTierNew, word, label }: ComboBadgeProps) {
  return (
    <span key={combo} className={MOTION_CLASS_BY_TIER_NEW[`${isTierNew}`]}>
      <span role="img" aria-label={label} className={CLASS_BY_TIER[tier]}>
        <span className="text-xs font-extrabold">{word}</span>
        <span className={COUNT_CLASS}>{`×${String(combo)}`}</span>
      </span>
    </span>
  );
}
