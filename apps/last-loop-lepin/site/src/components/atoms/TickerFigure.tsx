import clsx from 'clsx';

export type TickerFigureTone = 'paper' | 'sky' | 'forest';

export type TickerFigureSize = 'tall' | 'one-line-on-phone';

const CELL_CLASS_BY_TONE: Readonly<Record<TickerFigureTone, string>> = {
  paper: 'min-w-0 flex-1 flex-col short:flex-row px-3.5 py-1.5',
  sky: 'w-28 shrink-0 flex-col short:flex-row items-center justify-center border-l-2 border-dashed border-ink bg-sky',
  forest:
    'w-[86px] shrink-0 flex-col-reverse short:flex-row-reverse items-center justify-center border-l-2 border-dashed border-ink bg-forest text-center text-paper',
};

const VALUE_CLASS_BY_TONE: Readonly<Record<TickerFigureTone, string>> = {
  paper: 'text-[44px] short:text-[24px]',
  sky: 'text-[30px] short:text-[24px]',
  forest: 'text-[30px] short:text-[24px]',
};

const LINE_CLASS =
  'max-lg:w-auto max-lg:flex-auto max-lg:items-center max-lg:justify-center max-lg:gap-1.5 max-lg:px-2 max-lg:py-1 max-lg:leading-none';

const LINE_CLASS_BY_TONE: Readonly<Record<TickerFigureTone, string>> = {
  paper: 'max-lg:flex-row',
  sky: 'max-lg:flex-row',
  forest: 'max-lg:flex-row-reverse',
};

interface TickerFigureProps {
  readonly label: string;
  readonly value: string | number;
  readonly tone: TickerFigureTone;
  readonly size: TickerFigureSize;
  readonly isTimer?: boolean;
}

// @FollowsBlueprint atom-lookup-variants
export function TickerFigure({ label, value, tone, size, isTimer = false }: TickerFigureProps) {
  const isOnOneLine = size === 'one-line-on-phone';
  return (
    <div
      className={clsx(
        'flex gap-0.5 short:w-auto short:flex-auto short:items-center short:justify-center short:gap-1.5 short:px-2 short:py-0.5 short:leading-none',
        CELL_CLASS_BY_TONE[tone],
        isOnOneLine && [LINE_CLASS, LINE_CLASS_BY_TONE[tone]],
      )}
    >
      <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">{label}</dt>
      <dd
        className={clsx(
          'm-0 font-display font-black leading-none tabular-nums',
          VALUE_CLASS_BY_TONE[tone],
          isOnOneLine && 'max-lg:text-[24px]',
        )}
        role={isTimer ? 'timer' : undefined}
      >
        {value}
      </dd>
    </div>
  );
}
