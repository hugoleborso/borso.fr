import type { ReactNode } from 'react';
import { CARD_SCOPE_CLASS } from './display-styles';

interface CardProps {
  children: ReactNode;
}

const CARD_CLASS =
  CARD_SCOPE_CLASS +
  ' [--border-chip:0px] [--pad-day:0px] [--tilt-meter:0deg] [--cast-chip-day:0_0_#0000] [--color-chip-day:transparent] ' +
  'flex flex-col w-full px-4 py-1 rounded-card border-(length:--border-card) border-outline shadow-card';

// @FollowsBlueprint atom-plain
export function Card({ children }: CardProps) {
  return <div className={CARD_CLASS}>{children}</div>;
}
