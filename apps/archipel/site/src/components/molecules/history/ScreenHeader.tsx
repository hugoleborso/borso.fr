import { PaperButton } from '@site/components/atoms/history/PaperButton';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

interface ScreenHeaderProps {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly action?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ScreenHeader({ title, backLabel, onBack, action }: ScreenHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2">
      <PaperButton label={backLabel} onClick={onBack}>
        <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </PaperButton>
      <h1 className="font-display min-w-0 flex-1 truncate text-xl">{title}</h1>
      {action}
    </header>
  );
}
