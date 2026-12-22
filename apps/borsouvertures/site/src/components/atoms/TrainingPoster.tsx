import type { ReactNode } from 'react';
import { DISPLAY_CLASS } from './display-styles';

interface TrainingPosterProps {
  coach: ReactNode;
  text: string;
  size: number;
  fieldClass: string;
  celebration: ReactNode;
}

const TEXT_CLASS =
  DISPLAY_CLASS + ' text-3xl leading-tight text-balance hyphens-auto break-words animate-build-in';

// @FollowsBlueprint atom-plain
export function TrainingPoster({
  coach,
  text,
  size,
  fieldClass,
  celebration,
}: TrainingPosterProps) {
  return (
    <div className="relative flex shrink-0 self-center -mx-4 shadow-board roomy:mx-0">
      <div className={fieldClass} style={{ width: `${size}px`, height: `${size}px` }}>
        <div className="flex flex-col gap-4 h-full p-6">
          <div className="flex flex-1 justify-center min-h-0">
            <div className="h-full max-h-46 aspect-[148/172] origin-bottom animate-coach-in">
              {coach}
            </div>
          </div>
          <p className={TEXT_CLASS}>{text}</p>
        </div>
      </div>
      <span className="absolute left-1/2 top-1/2">{celebration}</span>
    </div>
  );
}
