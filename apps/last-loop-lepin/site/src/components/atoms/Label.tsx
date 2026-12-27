import type { ReactNode } from 'react';

export const LABEL_CLASS =
  'text-[11px] short:leading-tight short:in-data-[tight=true]:leading-none font-medium uppercase tracking-[0.08em] short:tracking-[0.04em] text-ink-3';

interface LabelProps {
  readonly htmlFor: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Label({ htmlFor, children }: LabelProps) {
  return (
    <label className={LABEL_CLASS} htmlFor={htmlFor}>
      {children}
    </label>
  );
}
