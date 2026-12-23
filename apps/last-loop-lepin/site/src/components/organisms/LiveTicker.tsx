import { useTranslation } from 'react-i18next';
import { formatLoopDuration } from '../../lib/formatters.utils';
import { Show } from '../atoms/Show';
import { TickerFigure } from '../atoms/TickerFigure';

interface LiveTickerProps {
  readonly loopIndex: number;
  readonly msUntilTop: number;
  readonly runnersInRace: number;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function LiveTicker({ loopIndex, msUntilTop, runnersInRace, isRaceOver }: LiveTickerProps) {
  const { t } = useTranslation();
  return (
    <dl aria-live="off" className="m-0 flex shrink-0 border-2 border-ink bg-card text-ink">
      <TickerFigure tone="paper" label={t('live.ticker.loop')} value={loopIndex} />
      <Show when={!isRaceOver}>
        <TickerFigure
          tone="sky"
          label={t('live.ticker.top-in')}
          value={formatLoopDuration(msUntilTop)}
          isTimer
        />
      </Show>
      <TickerFigure
        tone="forest"
        label={t(isRaceOver ? 'live.ticker.finishers' : 'live.ticker.in-race')}
        value={runnersInRace}
      />
    </dl>
  );
}
