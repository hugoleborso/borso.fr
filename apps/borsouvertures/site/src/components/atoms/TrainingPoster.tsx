import type { ReactNode } from 'react';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { DISPLAY_CLASS } from './display-styles';

interface TrainingPosterProps {
  coach: ReactNode;
  prompt: ReactNode;
  isPromptLong: boolean;
  action: ReactNode;
  fieldClass: string;
  celebration: ReactNode;
}

const TEXT_CLASS =
  DISPLAY_CLASS + ' leading-tight text-balance hyphens-auto break-words animate-build-in';

const TEXT_CLASS_BY_LONG: ValueByFlag<string> = {
  true: TEXT_CLASS + ' text-xl',
  false: TEXT_CLASS + ' text-3xl',
};

// @FollowsBlueprint atom-plain
export function TrainingPoster({
  coach,
  prompt,
  isPromptLong,
  action,
  fieldClass,
  celebration,
}: TrainingPosterProps) {
  return (
    <div className="relative flex shrink-0 shadow-board">
      <div className={fieldClass}>
        <div className="flex flex-col gap-4 size-(--board-size) p-6">
          <div className="flex flex-1 justify-center min-h-0">
            <div className="h-full max-h-46 aspect-[148/172] origin-bottom animate-coach-in">
              {coach}
            </div>
          </div>
          <div className={TEXT_CLASS_BY_LONG[`${isPromptLong}`]}>{prompt}</div>
        </div>
        <div className="absolute top-1 right-3 flex min-h-11">{action}</div>
      </div>
      <span className="absolute left-1/2 top-1/2">{celebration}</span>
    </div>
  );
}
