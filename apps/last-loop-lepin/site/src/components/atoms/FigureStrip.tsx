import clsx from 'clsx';

export type FigureStripSize = 'compact' | 'large';

export interface StripFigure {
  readonly key: string;
  readonly value: string;
  readonly unit: string;
}

const CELL_CLASS_BY_SIZE: Readonly<Record<FigureStripSize, string>> = {
  compact: 'py-2 short:py-1',
  large: 'py-3',
};

const VALUE_CLASS_BY_SIZE: Readonly<Record<FigureStripSize, string>> = {
  compact: 'text-[26px]',
  large: 'text-[36px]',
};

const UNIT_CLASS_BY_SIZE: Readonly<Record<FigureStripSize, string>> = {
  compact: 'text-[11px]',
  large: 'text-[11px]',
};

interface FigureStripProps {
  readonly figures: readonly StripFigure[];
  readonly size: FigureStripSize;
  readonly className?: string;
}

// @FollowsBlueprint atom-lookup-variants
export function FigureStrip({ figures, size, className }: FigureStripProps) {
  return (
    <dl
      className={clsx(
        'm-0 grid grid-cols-3 divide-x-2 divide-ink bg-card text-center font-mono text-ink',
        className,
      )}
    >
      {figures.map((figure) => (
        <div key={figure.key} className={clsx('flex flex-col-reverse', CELL_CLASS_BY_SIZE[size])}>
          <dt className={clsx('uppercase', UNIT_CLASS_BY_SIZE[size])}>{figure.unit}</dt>
          <dd
            className={clsx(
              'm-0 font-display font-black leading-[0.92] tabular-nums',
              VALUE_CLASS_BY_SIZE[size],
            )}
          >
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
