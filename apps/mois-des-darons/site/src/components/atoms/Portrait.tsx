import { clsx } from 'clsx';
import { selectPortraitInitial } from './portrait-initial.core';

const CLASS_BY_SIZE = {
  sm: 'size-6 text-xs',
  md: 'size-10 text-base',
  lg: 'size-24 text-4xl',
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
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-mustard font-tape font-bold text-ink',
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
