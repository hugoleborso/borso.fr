import { clsx } from 'clsx';
import { selectPortraitInitial } from './portrait-initial.core';

const CLASS_BY_SIZE = {
  sm: 'size-8 text-base',
  md: 'size-11 text-xl',
  lg: 'size-[min(var(--portrait-size),60vw-5rem)] text-[length:calc(var(--portrait-size)*2/3)] leading-none lg:size-48 lg:text-9xl',
} as const;

interface PortraitProps {
  readonly pseudo: string;
  readonly photoAddress: string | null;
  readonly size?: keyof typeof CLASS_BY_SIZE;
}

// @FollowsBlueprint atom-plain
export function Portrait({ pseudo, photoAddress, size = 'md' }: PortraitProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-flex shrink-0 items-center justify-center overflow-hidden bg-ink font-display text-butter',
        CLASS_BY_SIZE[size],
      )}
    >
      {photoAddress === null ? (
        selectPortraitInitial(pseudo)
      ) : (
        <img src={photoAddress} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}
