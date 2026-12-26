import type { ReactNode } from 'react';

interface TrainingPromptRowProps {
  coach: ReactNode;
  prompt: ReactNode;
  action: ReactNode;
  children: ReactNode;
}

const PROMPT_CLASS =
  'flex flex-col flex-1 gap-1 min-w-0 short:flex-row-reverse short:items-start short:justify-end short:gap-2';

const BUBBLE_CLASS =
  'relative flex flex-col justify-center gap-1.5 min-w-0 min-h-15 px-5 py-3 rounded-card ' +
  'bg-bubble text-on-bubble shadow-bubble animate-say ' +
  'before:absolute before:-left-1.5 before:bottom-5 before:size-(--bubble-tail) before:rotate-45 before:rounded-sm before:bg-bubble before:-z-1';

// @FollowsBlueprint atom-plain
export function TrainingPromptRow({ coach, prompt, action, children }: TrainingPromptRowProps) {
  if (coach === null) {
    return (
      <>
        {prompt === null ? null : (
          <div className="flex items-center gap-3 basis-11 shrink-999">
            <div className={PROMPT_CLASS}>{prompt}</div>
            {action}
          </div>
        )}
        {children}
      </>
    );
  }
  return (
    <>
      <div className="isolate flex flex-1 items-center justify-center gap-4 min-h-0">
        <div className="w-26 portrait:shorter:w-16 shrink-0 origin-bottom animate-coach-in">
          {coach}
        </div>
        <div className={BUBBLE_CLASS}>{prompt}</div>
      </div>
      <div className="flex items-center shrink-0 min-h-11">
        {children}
        {action}
      </div>
    </>
  );
}
