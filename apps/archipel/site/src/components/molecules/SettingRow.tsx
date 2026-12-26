import type { ReactNode } from 'react';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';

interface SettingRowProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function SettingRow({ concept, label, children }: SettingRowProps) {
  return (
    <div className="flex h-[54px] short:h-auto short:min-h-11 items-center gap-2.5 px-0.5">
      <GameIcon concept={concept} size={22} className="text-ink shrink-0" />
      <span className="text-row min-w-0 flex-1">{label}</span>
      {children}
    </div>
  );
}
