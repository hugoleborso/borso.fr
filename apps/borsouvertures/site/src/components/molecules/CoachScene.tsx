import type { ReactNode } from 'react';
import { CampfireScene } from '@/components/atoms/CampfireScene';
import { SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';
import { type MessageLength, selectMessageLength } from './message-length.core';

interface CoachSceneProps {
  coach: ReactNode;
  message: string;
  action: ReactNode;
  children: ReactNode;
}

const BUBBLE_CLASS =
  'relative z-2 flex flex-col items-start mt-auto self-end mr-4 w-44 px-4 max-[22rem]:px-2.5 pt-3 pb-3.5 ' +
  'mb-(--bubble-lift) has-[button]:[--bubble-lift:5rem] max-[22rem]:mb-8 short:mb-8 short:w-48 rounded-card bg-bubble shadow-bubble ' +
  'font-bold leading-[1.22] text-on-bubble [--color-ink:var(--color-on-bubble)] animate-say ' +
  'before:absolute before:-left-2 before:bottom-7 before:size-5 before:rotate-45 before:rounded-sm before:bg-bubble';

const COACH_CLASS =
  'absolute z-1 left-5 bottom-5.5 w-41.5 max-[22rem]:w-27 short:left-3 short:bottom-8 short:w-37';

const ACTION_CLASS =
  '-mx-2 max-w-[calc(100%+1rem)] empty:hidden [&_button]:text-left [&_button]:whitespace-normal';

const MESSAGE_CLASS_BY_LENGTH: Record<MessageLength, string> = {
  short: 'text-lg text-balance',
  long: 'text-base text-pretty',
};

const BUBBLE_CLASS_BY_LENGTH: Record<MessageLength, string> = {
  short: BUBBLE_CLASS + ' [--bubble-lift:8.5rem]',
  long: BUBBLE_CLASS + ' [--bubble-lift:5rem]',
};

const SHEET_CLASS =
  SHEET_SCOPE_CLASS +
  ' relative flex flex-col px-4 pt-4 pb-3 short:pt-3 -mt-(--ground-lift) rounded-t-ground';

// @FollowsBlueprint molecule-presentational
export function CoachScene({ coach, message, action, children }: CoachSceneProps) {
  const length = selectMessageLength(message);
  return (
    <div className="flex flex-col overflow-x-clip min-h-[calc(100svh-var(--spacing-tab-bar)-env(safe-area-inset-bottom))] -mx-[calc(50vw-50%)] -mb-6 -mt-[calc(3rem+env(safe-area-inset-top))]">
      <div className="relative flex flex-1 flex-col min-h-72 short:min-h-64">
        <div className="absolute inset-0 overflow-hidden">
          <CampfireScene />
        </div>
        <div className="relative flex flex-1 flex-col w-full max-w-xl mx-auto pt-[calc(env(safe-area-inset-top)+3.5rem)] short:pt-[calc(env(safe-area-inset-top)+3rem)]">
          <div key={message} className={BUBBLE_CLASS_BY_LENGTH[length]}>
            <p className={MESSAGE_CLASS_BY_LENGTH[length]}>{message}</p>
            <div className={ACTION_CLASS}>{action}</div>
          </div>
          <div className={COACH_CLASS}>
            <div className="origin-bottom animate-coach-in">{coach}</div>
          </div>
        </div>
      </div>
      <div className={SHEET_CLASS}>
        <div className="flex flex-col gap-4 short:gap-2.5 w-full max-w-xl mx-auto">{children}</div>
      </div>
    </div>
  );
}
