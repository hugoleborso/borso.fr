import { useTranslation } from 'react-i18next';
import type { RunnerStanding } from '../../routes/runner-profile.core';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';

const FINISHER_ICON_SIZE_PX = 16;

const LABEL_KEY_BY_STANDING = {
  'in-race': 'live.where.in-race',
  finisher: 'live.where.finisher',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

interface StandingMarkProps {
  readonly standing: RunnerStanding;
}

// @FollowsBlueprint molecule-presentational
export function StandingMark({ standing }: StandingMarkProps) {
  const { t } = useTranslation();
  const label = t(LABEL_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex });
  return (
    <>
      <Show when={standing.kind === 'finisher'}>
        <span className="relative inline-flex items-center gap-1 align-middle">
          <span className="text-forest">
            <Icon name="check-circle" size={FINISHER_ICON_SIZE_PX} />
          </span>
          <span aria-hidden="true">{t('common.loop-short', { loop: standing.loopIndex })}</span>
          <span className="sr-only">{label}</span>
        </span>
      </Show>
      <Show when={standing.kind !== 'finisher'}>{label}</Show>
    </>
  );
}
