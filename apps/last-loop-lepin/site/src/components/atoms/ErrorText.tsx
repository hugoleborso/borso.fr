import clsx from 'clsx';
import type { ReactNode } from 'react';

const ERROR_TEXT_CLASS =
  'break-words font-mono text-[12px] short:text-[11px] short:leading-tight short:in-data-[tight=true]:leading-none text-danger';

interface ErrorTextProps {
  readonly children: ReactNode;
  readonly className?: string;
}

// @FollowsBlueprint atom-plain
export function ErrorText({ children, className }: ErrorTextProps) {
  return (
    <div role="alert" className={clsx(ERROR_TEXT_CLASS, className)}>
      {children}
    </div>
  );
}
