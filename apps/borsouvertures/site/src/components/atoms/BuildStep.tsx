import type { ReactNode } from 'react';

interface BuildStepProps {
  order: number;
  children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function BuildStep({ order, children }: BuildStepProps) {
  return (
    <div
      className="min-w-0 animate-build-in"
      style={{ animationDelay: `calc(var(--motion-stagger) * ${String(order)})` }}
    >
      {children}
    </div>
  );
}
