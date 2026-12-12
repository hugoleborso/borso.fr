import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import type { RankedRunnerDto } from '../../lib/race.types';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';

const AVATAR_RING = {
  focused: 'border-[3px] border-ink',
  other: 'border-2 border-paper',
} as const;

interface FollowedRunnersStripProps {
  readonly followed: readonly RankedRunnerDto[];
  readonly focusedSlug: string | null;
  readonly onPick: (runnerSlug: string) => void;
  readonly onOpenSheet: () => void;
}

// @FollowsBlueprint organism-presentational
export function FollowedRunnersStrip({
  followed,
  focusedSlug,
  onPick,
  onOpenSheet,
}: FollowedRunnersStripProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <h2 className="m-0 shrink-0 font-mono text-[11px] font-semibold uppercase tracking-[2px]">
          {t('live.followed')}
        </h2>
        <ul className="m-0 flex min-w-0 list-none gap-2.5 overflow-x-auto p-0">
          {followed.map((entry) => {
            const isFocused = entry.runner.slug === focusedSlug;
            return (
              <li key={entry.runner.slug} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={isFocused}
                  aria-label={t('live.followed-pick', { name: entry.runner.displayName })}
                  className={clsx(
                    'flex h-10 w-10 items-center justify-center rounded-full bg-rust p-0 font-display text-[16px] font-black uppercase text-on-rust',
                    AVATAR_RING[isFocused ? 'focused' : 'other'],
                  )}
                  onClick={() => {
                    onPick(entry.runner.slug);
                  }}
                >
                  {initialsAvatar(entry.runner.displayName).initials}
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          aria-label={t('follow.sheet.open')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-ink bg-transparent p-0 text-ink"
          onClick={onOpenSheet}
        >
          <Icon name="plus" />
        </button>
      </div>
      <Show when={followed.length === 0}>
        <p className="m-0 text-[14px] text-ink-3">{t('live.followed-empty')}</p>
      </Show>
    </section>
  );
}
