import type { JSX } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

export interface HistoryButtonProps {
  readonly label: string;
  readonly count: number;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function HistoryButton({ label, count, onOpen }: HistoryButtonProps): JSX.Element {
  return (
    <Button
      variant="quiet"
      aria-label={label}
      onClick={onOpen}
      className="shrink-0 px-2 tabular-nums"
    >
      <Icon name="activity" size={20} />
      {count}
    </Button>
  );
}
