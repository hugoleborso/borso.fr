import type { ValueByFlag } from '@/lib/componentTable.types';
import type { ComboTier } from '@/training/training-view.core';

interface ComboBadgeProps {
  combo: number;
  tier: ComboTier;
  isTierNew: boolean;
  label: string;
}

const BADGE_CLASS =
  'inline-flex items-center justify-center shrink-0 rounded-badge font-heading font-heavy leading-none tabular-nums';

const CLASS_BY_TIER: Record<ComboTier, string> = {
  none: 'hidden',
  building: BADGE_CLASS + ' size-8 text-sm bg-surface text-ink',
  warm: BADGE_CLASS + ' size-9 text-base bg-combo-warm text-on-combo-warm',
  hot: BADGE_CLASS + ' size-10 text-lg bg-combo-hot text-on-combo-hot',
  blazing: BADGE_CLASS + ' size-12 text-xl bg-combo-blazing text-on-combo-blazing',
};

const MOTION_CLASS_BY_TIER_NEW: ValueByFlag<string> = {
  true: 'inline-flex animate-combo-leap',
  false: 'inline-flex animate-combo-pop',
};

// @FollowsBlueprint atom-lookup-variants
export function ComboBadge({ combo, tier, isTierNew, label }: ComboBadgeProps) {
  return (
    <span key={combo} className={MOTION_CLASS_BY_TIER_NEW[`${isTierNew}`]}>
      <span role="img" aria-label={label} className={CLASS_BY_TIER[tier]}>
        {`×${String(combo)}`}
      </span>
    </span>
  );
}
