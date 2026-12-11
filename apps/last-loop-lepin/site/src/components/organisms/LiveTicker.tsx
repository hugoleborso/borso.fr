import { useTranslation } from 'react-i18next';
import { formatLoopDuration } from '../../lib/formatters.utils';
import { TickerFigure } from '../atoms/TickerFigure';

interface LiveTickerProps {
  readonly loopIndex: number;
  readonly msUntilTop: number;
  readonly runnersInRace: number;
}

// @FollowsBlueprint organism-presentational
export function LiveTicker({ loopIndex, msUntilTop, runnersInRace }: LiveTickerProps) {
  const { t } = useTranslation();
  return (
    <dl
      aria-live="off"
      className="m-0 grid grid-cols-3 border-2 border-ink bg-forest px-2 py-3 text-paper"
    >
      <TickerFigure label={t('live.ticker.loop')} value={loopIndex} />
      <TickerFigure
        label={t('live.ticker.top-in')}
        value={formatLoopDuration(msUntilTop)}
        isTimer
      />
      <TickerFigure label={t('live.ticker.in-race')} value={runnersInRace} />
    </dl>
  );
}
