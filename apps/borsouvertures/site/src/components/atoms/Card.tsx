import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Card({ children }: CardProps) {
  return (
    <div className="flex flex-col w-full px-4 py-1 rounded-card border-(length:--border-card) border-card-edge bg-card text-on-card shadow-card">
      {children}
    </div>
  );
}
