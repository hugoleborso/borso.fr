import { clsx } from 'clsx';
import type { ReactNode } from 'react';

const CLASS_BY_SIZE = {
  panel: {
    box: 'h-54 min-h-[calc(5rem-var(--shell-shortage)*0.3)] lg:h-60',
    band: 'h-[78%] lg:h-[80%]',
    value: 'text-[66.7cqh] lg:text-[73.4cqh]',
  },
  words: {
    box: 'h-80 min-h-[calc(15rem-var(--shell-shortage)*0.5)] lg:h-96',
    band: 'h-[80%] lg:h-[75%]',
    value: 'text-[min(31.25cqh,27cqw)] lg:text-[50cqh]',
  },
  poster: {
    box: 'h-80 min-h-[calc(9rem-var(--shell-shortage)*0.3)] lg:h-104',
    band: 'h-[75%] lg:h-[81%]',
    value: 'text-[min(57.5cqh,49.2cqw)] lg:text-[69.2cqh]',
  },
} as const;

interface PosterBandProps {
  readonly children: ReactNode;
  readonly size: keyof typeof CLASS_BY_SIZE;
  readonly isStruck?: boolean;
}

// @FollowsBlueprint atom-lookup-variants
export function PosterBand({ children, size, isStruck = false }: PosterBandProps) {
  const look = CLASS_BY_SIZE[size];
  return (
    <div
      className={clsx(
        'relative flex w-full shrink items-center overflow-x-clip [container-type:size]',
        look.box,
      )}
    >
      <span
        aria-hidden="true"
        className={clsx('absolute inset-x-[-10%] top-1/2 -translate-y-1/2 -rotate-4', look.band)}
      >
        <span
          className={clsx(
            'block size-full bg-brick',
            isStruck ? 'motion-safe:animate-band-in' : null,
          )}
        />
      </span>
      <div className="relative mx-auto w-full max-w-360 -rotate-4 px-5 lg:px-10">
        <div
          className={clsx(
            'w-fit origin-left font-display leading-none text-paper uppercase',
            look.value,
            isStruck ? 'motion-safe:animate-stamp-in' : null,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
