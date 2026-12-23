import { clsx } from 'clsx';

const CLASS_BY_SIZE = {
  huge: 'text-[8.5rem]',
  large: 'text-[6.25rem]',
  medium: 'text-7xl',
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
