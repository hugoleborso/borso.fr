import type { ReactNode } from 'react';
import { CARD_SCOPE_CLASS } from './display-styles';

interface CardProps {
  children: ReactNode;
}

const CARD_CLASS = CARD_SCOPE_CLASS + ' flex flex-col w-full px-4 py-1 rounded-card shadow-card';

// @FollowsBlueprint atom-plain
export function Card({ children }: CardProps) {
  return <div className={CARD_CLASS}>{children}</div>;
}
