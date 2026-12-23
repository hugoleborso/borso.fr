import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface PaperPanelProps {
  readonly children: ReactNode;
}

const PEG_CLASS = 'absolute top-2 size-2.5 rounded-full bg-line-strong shadow-peg';

// @FollowsBlueprint atom-plain
export function PaperPanel({ children }: PaperPanelProps) {
  return (
    <section className="relative rounded-md bg-paper px-4 pt-7 pb-5 shadow-paper">
      <span aria-hidden="true" className={clsx(PEG_CLASS, 'left-2')} />
      <span aria-hidden="true" className={clsx(PEG_CLASS, 'right-2')} />
      {children}
    </section>
  );
}
