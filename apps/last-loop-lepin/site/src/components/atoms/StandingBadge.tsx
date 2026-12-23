import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RunnerStanding } from '../../routes/runner-profile.core';

const LABEL_KEY_BY_KIND = {
  'in-race': 'runner-profile.standing.in-race',
  finisher: 'runner-profile.standing.finisher',
  'did-not-finish': 'runner-profile.standing.did-not-finish',
  'did-not-start': 'runner-profile.standing.did-not-start',
} as const;

const BADGE_CLASS_BY_KIND = {
  'in-race': 'bg-ink',
  finisher: 'bg-forest',
  'did-not-finish': 'bg-rust',
  'did-not-start': 'bg-rust',
} as const;

interface StandingBadgeProps {
  readonly standing: RunnerStanding;
}

// @FollowsBlueprint atom-lookup-variants
export function StandingBadge({ standing }: StandingBadgeProps) {
  const { t } = useTranslation();
  return (
    <span
      className={clsx(
        'shrink-0 border-2 border-paper px-2 py-1 font-mono text-[11px] font-semibold uppercase text-paper',
        BADGE_CLASS_BY_KIND[standing.kind],
      )}
    >
      {t(LABEL_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
    </span>
  );
}
