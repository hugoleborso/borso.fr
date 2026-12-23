import { clsx } from 'clsx';
import { fitName } from '../../lib/name-fit.adapter';

interface FittedNameProps {
  readonly children: string;
  readonly className?: string;
}

// @FollowsBlueprint atom-plain
export function FittedName({ children, className }: FittedNameProps) {
  return (
    <span
      key={`${children} ${className ?? ''}`}
      ref={fitName}
      className={clsx('min-w-0 overflow-hidden whitespace-nowrap', className)}
    >
      {children}
    </span>
  );
}
