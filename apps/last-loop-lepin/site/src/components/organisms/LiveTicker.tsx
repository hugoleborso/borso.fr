import { useTranslation } from 'react-i18next';
import { formatLoopDuration } from '../../lib/formatters.utils';
import { Show } from '../atoms/Show';
import { TickerFigure, type TickerFigureSize } from '../atoms/TickerFigure';

interface LiveTickerProps {
  readonly loopIndex: number | null;
  readonly msUntilTop: number;
  readonly runnersInRace: number | null;
  readonly isRaceOver: boolean;
  readonly size: TickerFigureSize;
}

// @FollowsBlueprint organism-presentational
export function LiveTicker({
  loopIndex,
  msUntilTop,
  runnersInRace,
  isRaceOver,
  size,
}: LiveTickerProps) {
  const { t } = useTranslation();
  return (
    <dl aria-live="off" className="m-0 flex shrink-0 border-2 border-ink bg-card text-ink">
      <TickerFigure
        tone="paper"
        size={size}
        label={t('live.ticker.loop')}
        value={loopIndex ?? t('common.empty-value')}
      />
      <Show when={!isRaceOver}>
        <TickerFigure
          tone="sky"
          size={size}
          label={t('live.ticker.top-in')}
          value={formatLoopDuration(msUntilTop)}
          isTimer
        />
      </Show>
      <TickerFigure
        tone="forest"
        size={size}
        label={
          isRaceOver
            ? t('live.ticker.finishers', { count: runnersInRace ?? 0 })
            : t('live.ticker.in-race')
        }
        value={runnersInRace ?? t('common.empty-value')}
      />
    </dl>
  );
}
