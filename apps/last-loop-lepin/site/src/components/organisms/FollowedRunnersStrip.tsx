import { useTranslation } from 'react-i18next';
import type { RankedRunnerDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';

interface FollowedRunnersStripProps {
  readonly followed: readonly RankedRunnerDto[];
  readonly focusedSlug: string | null;
  readonly onPick: (runnerSlug: string) => void;
}

// @FollowsBlueprint organism-presentational
export function FollowedRunnersStrip({ followed, focusedSlug, onPick }: FollowedRunnersStripProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
        {t('live.followed')}
      </h2>
      <Show when={followed.length === 0}>
        <p className="m-0 text-[14px] text-ink-3">{t('live.followed-empty')}</p>
      </Show>
      <ul className="m-0 flex list-none gap-2 overflow-x-auto p-0">
        {followed.map((entry) => (
          <li key={entry.runner.slug} className="shrink-0">
            <button
              type="button"
              aria-pressed={entry.runner.slug === focusedSlug}
              aria-label={t('live.followed-pick', { name: entry.runner.displayName })}
              className="min-h-11 border-2 border-ink bg-card px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
              onClick={() => {
                onPick(entry.runner.slug);
              }}
            >
              {entry.runner.displayName}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
