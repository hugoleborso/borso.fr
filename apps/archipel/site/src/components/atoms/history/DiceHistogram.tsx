import { cx } from 'class-variance-authority';
import { useTranslation } from 'react-i18next';

export interface DiceBar {
  readonly sum: number;
  readonly rolled: number;
  readonly expected: number;
}

interface DiceHistogramProps {
  readonly bars: readonly DiceBar[];
  readonly rollCount: number;
}

const ROBBER_SUM = 7;
const FULL_HEIGHT = 100;

// @FollowsBlueprint atom-plain
export function DiceHistogram({ bars, rollCount }: DiceHistogramProps) {
  const { t } = useTranslation('history');
  const tallest = Math.max(1, ...bars.flatMap((bar) => [bar.rolled, bar.expected]));
  const heightOf = (value: number) => `${(value / tallest) * FULL_HEIGHT}%`;
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-center justify-between">
        <span className="font-display text-sm">{t('stats.rolls', { count: rollCount })}</span>
        <span className="text-ink-soft flex items-center gap-1.5 text-xs">
          <span aria-hidden="true" className="border-gold w-5 border-t-2 border-dashed" />
          {t('stats.expected')}
        </span>
      </figcaption>
      <ol className="flex h-36 items-end gap-1.5" aria-label={t('stats.histogram')}>
        {bars.map((bar) => (
          <li
            key={bar.sum}
            className="relative flex h-full flex-1 flex-col justify-end"
            aria-label={t('stats.bar', { sum: bar.sum, count: bar.rolled })}
          >
            <span
              aria-hidden="true"
              className="border-gold absolute inset-x-[-3px] border-t-2 border-dashed"
              style={{ bottom: heightOf(bar.expected) }}
            />
            <span
              aria-hidden="true"
              className={cx(
                'w-full rounded-t-[3px]',
                bar.sum === ROBBER_SUM ? 'bg-player-red' : 'bg-player-blue',
              )}
              style={{ height: heightOf(bar.rolled) }}
            />
          </li>
        ))}
      </ol>
      <ol aria-hidden="true" className="font-display text-ink-soft text-nav flex gap-1.5">
        {bars.map((bar) => (
          <li key={bar.sum} className="flex-1 text-center">
            {bar.sum}
          </li>
        ))}
      </ol>
    </figure>
  );
}
