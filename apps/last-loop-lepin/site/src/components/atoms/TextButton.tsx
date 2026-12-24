import clsx from 'clsx';
import type { ReactNode } from 'react';
import { TEXT_LINK_CLASS_BY_LOOK } from './text-link-styles';

interface TextButtonProps {
  readonly onClick: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TextButton({ onClick, children }: TextButtonProps) {
  return (
    <button
      type="button"
      className={clsx(TEXT_LINK_CLASS_BY_LOOK.default, 'self-start text-left')}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
