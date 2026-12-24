import { clsx } from 'clsx';

const CLASS_BY_SIZE = {
  huge: 'text-[length:min(var(--score-height)*0.667,var(--score-height)-3.4rem+var(--shell-shortage)*0.2,50vw-3.2rem)]',
  large: 'text-[length:min(var(--score-height)*0.49,40vw-3.125rem)]',
  medium: 'text-[length:calc(var(--score-height)*0.353)]',
  small: 'text-[length:calc(var(--score-height)*0.265)]',
} as const;

interface ScoreFigureProps {
  readonly children: number;
  readonly size: keyof typeof CLASS_BY_SIZE;
}

// @FollowsBlueprint atom-lookup-variants
export function ScoreFigure({ children, size }: ScoreFigureProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx('-ml-0.5 font-display leading-none text-brick', CLASS_BY_SIZE[size])}
    >
      {children}
    </span>
  );
}
