import type { JSX } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

export interface SheetOpenerProps {
  readonly label: string;
  readonly count?: number;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function SheetOpener({ label, count, onOpen }: SheetOpenerProps): JSX.Element {
  return (
    <Button
      size="lg"
      onClick={onOpen}
      className="w-full shrink-0 justify-start px-4 border-line rounded-lg"
    >
      {label}
      <span className="ml-auto font-normal tabular-nums text-ink-muted">{count}</span>
      <Icon name="chevron" size={16} className="text-ink-muted" />
    </Button>
  );
}
