import { clsx } from 'clsx';
interface StepDotsProps {
  readonly count: number;
  readonly current: number;
}

// @FollowsBlueprint atom-plain
export function StepDots({ count, current }: StepDotsProps) {
  return (
    <span className="flex gap-1" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={clsx(
            'h-1.5 w-6 rounded-full',
            index === current ? 'bg-gold' : 'bg-parchment-light',
          )}
        />
      ))}
    </span>
  );
}
