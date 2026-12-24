import clsx from 'clsx';
import type { ChipProps } from './Chip';

const TAP_TARGET_CLASS_NAME =
  "relative after:absolute after:inset-x-0 after:-inset-y-[11px] after:content-['']";

// @FollowsBlueprint atom-plain
export function ChipLink({ address, className, children }: ChipProps) {
  return (
    <a
      href={address}
      target="_blank"
      rel="noopener noreferrer"
      className={clsx(TAP_TARGET_CLASS_NAME, className)}
    >
      {children}
    </a>
  );
}
