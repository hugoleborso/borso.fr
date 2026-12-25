import { clsx } from 'clsx';
import { type BubblesPlot, layoutBubbles } from './bubbles-drawing.utils';
import { ChartTexts } from './ChartTexts';

// @FollowsBlueprint atom-plain
export function BubblesDrawing({ label, ...plot }: BubblesPlot & { readonly label: string }) {
  const { size, labelSize } = plot;
  const { grid, bubbles, leaders, texts } = layoutBubbles(plot);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>
      {grid.map(({ key, isZero, ...ends }) => (
        <line key={key} {...ends} className={clsx(isZero ? 'stroke-ink' : 'stroke-line')} />
      ))}
      {bubbles.map(({ key, x, y, radius }) => (
        <circle
          key={key}
          cx={x}
          cy={y}
          r={radius}
          className="fill-brick/85 stroke-paper stroke-2"
        />
      ))}
      {leaders.map(({ key, ...ends }) => (
        <line key={key} {...ends} className="stroke-ink-faint" />
      ))}
      <ChartTexts texts={texts} />
    </svg>
  );
}
