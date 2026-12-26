import type { ReactNode } from 'react';
import { Show } from './Show';

interface CardHeaderProps {
  readonly title?: string;
  readonly hint?: ReactNode;
}

// @FollowsBlueprint atom-plain
export function CardHeader({ title, hint }: CardHeaderProps) {
  return (
    <div className="flex shrink-0 items-baseline justify-between gap-3 px-4 py-2.5 short:py-1.5 border-b-2 border-ink">
      <Show when={title !== undefined}>
        <h2 className="font-display text-[13px] font-semibold uppercase tracking-[0.06em]">
          {title}
        </h2>
      </Show>
      {hint}
    </div>
  );
}
