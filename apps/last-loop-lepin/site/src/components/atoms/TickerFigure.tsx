const TICKER_CELL_CLASS =
  'flex min-w-0 flex-col items-center gap-0.5 border-l-2 border-paper/30 first:border-l-0';
const TICKER_LABEL_CLASS =
  'font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-paper/70';
const TICKER_VALUE_CLASS = 'font-display text-[22px] font-black tabular-nums';

interface TickerFigureProps {
  readonly label: string;
  readonly value: string | number;
  readonly isTimer?: boolean;
}

// @FollowsBlueprint atom-plain
export function TickerFigure({ label, value, isTimer = false }: TickerFigureProps) {
  return (
    <div className={TICKER_CELL_CLASS}>
      <dt className={TICKER_LABEL_CLASS}>{label}</dt>
      <dd className={TICKER_VALUE_CLASS} role={isTimer ? 'timer' : undefined}>
        {value}
      </dd>
    </div>
  );
}
