import { clsx } from 'clsx';
import type { ReactNode } from 'react';

const POINTS =
  '58,0 66.7,8.9 77.8,3.5 82.9,14.8 95.3,13.6 96.2,25.9 108.2,29 104.9,40.9 115.1,47.9 107.9,58 115.1,68.1 104.9,75.1 108.2,87 96.2,90.1 95.3,102.4 82.9,101.2 77.8,112.5 66.7,107.1 58,116 49.3,107.1 38.2,112.5 33.1,101.2 20.7,102.4 19.8,90.1 7.8,87 11.1,75.1 0.9,68.1 8.1,58 0.9,47.9 11.1,40.9 7.8,29 19.8,25.9 20.7,13.6 33.1,14.8 38.2,3.5 49.3,8.9';

const CLASS_BY_SIZE = {
  poster: {
    shape: 'size-(--poster-burst-size) lg:size-[19.6em]',
    label: 'text-[max(1.2em,0.6875rem)] lg:text-[1.9em]',
    value: 'text-[2.8em] lg:text-[4.8em]',
  },
  score: {
    shape: 'size-(--burst-size)',
    label: 'text-[max(0.6875rem,min(0.8125rem,var(--burst-size)*0.105))]',
    value: 'text-[length:min(2.5rem,var(--burst-size)*0.323)]',
  },
} as const;

interface StarburstProps {
  readonly label: string;
  readonly children: ReactNode;
  readonly size?: keyof typeof CLASS_BY_SIZE;
}

// @FollowsBlueprint atom-lookup-variants
export function Starburst({ label, children, size = 'score' }: StarburstProps) {
  const look = CLASS_BY_SIZE[size];
  return (
    <span className={clsx('relative grid shrink-0 place-items-center text-butter', look.shape)}>
      <svg aria-hidden="true" viewBox="0 0 116 116" className="absolute inset-0 size-full">
        <polygon points={POINTS} className="fill-ink" />
      </svg>
      <span className="relative flex rotate-8 flex-col items-center whitespace-nowrap">
        <span className={clsx('leading-tight font-bold', look.label)}>{label}</span>
        <span className={clsx('font-display leading-[1.15]', look.value)}>{children}</span>
      </span>
    </span>
  );
}
