import { clsx } from 'clsx';
import type { ReactNode } from 'react';

const CLASS_BY_SIZE = {
  panel: {
    box: 'min-h-54 lg:min-h-60',
    band: 'h-42 lg:h-48',
    value: 'text-[9rem] lg:text-[11rem]',
  },
  words: {
    box: 'min-h-80 lg:min-h-96',
    band: 'h-64 lg:h-72',
    value: 'text-[6.25rem] lg:text-[12rem]',
  },
  poster: {
    box: 'min-h-80 lg:min-h-104',
    band: 'h-60 lg:h-84',
    value: 'text-[11.5rem] lg:text-[18rem]',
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
    <div className={clsx('relative flex w-full items-center overflow-x-clip', look.box)}>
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
