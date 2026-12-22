import type { ReactNode } from 'react';
import { CampfireScene } from '@/components/atoms/CampfireScene';
import { SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';
import { type MessageLength, selectMessageLength } from './message-length.core';

interface CoachSceneProps {
  band: ReactNode;
  coach: ReactNode;
  message: string;
  action: ReactNode;
  children: ReactNode;
}

const GROUND_CLASS =
  'relative flex flex-1 flex-col min-h-47 short:min-h-42 [body:has([data-band])_&]:min-h-0';

const SKY_CLASS =
  'absolute inset-x-0 bottom-0 -top-[calc(3rem+env(safe-area-inset-top))] [clip-path:inset(-20rem_0_0_0)]';

const BUBBLE_CLASS =
  'relative z-2 flex flex-col items-start mt-auto self-end mr-4 w-44 px-4 max-[22rem]:px-2.5 pt-3 pb-3.5 ' +
  'mb-(--bubble-lift) has-[button]:[--bubble-lift:5rem] [body:has([data-band])_&]:hidden max-[22rem]:mb-8 short:mb-8 short:has-[button]:mb-7 short:w-52 max-[22rem]:short:w-48 rounded-card bg-bubble shadow-bubble ' +
  'font-bold leading-[1.22] text-on-bubble [--color-ink:var(--color-on-bubble)] animate-say ' +
  'before:absolute before:-left-2 before:bottom-7 before:size-5 before:rotate-45 before:rounded-sm before:bg-bubble';

const COACH_CLASS =
  'absolute z-1 left-5 bottom-5.5 w-41.5 max-[22rem]:w-27 short:left-3 short:bottom-8 short:w-37 ' +
  '[body:has([data-band])_&]:relative [body:has([data-band])_&]:inset-auto [body:has([data-band])_&]:mt-auto [body:has([data-band])_&]:mx-auto [body:has([data-band])_&]:mb-5 [body:has([data-band])_&]:pt-3 [body:has([data-band])_&]:landscape:pt-6 [body:has([data-band])_&]:w-27 ' +
  '[:is([data-band],:has([data-band]))~main:has([data-band])_&]:short:w-20' +
  ' [body:has([data-band])_&]:[--animate-coach-in:var(--animate-coach-fade-in)] [body:has([data-band])_&]:[--animate-coach-enter-happy:var(--animate-coach-fade-in)] [body:has([data-band])_&]:[--animate-coach-enter-fired-up:var(--animate-coach-fade-in)] [body:has([data-band])_&]:[--animate-coach-enter-proud:var(--animate-coach-fade-in)] [body:has([data-band])_&]:[--animate-coach-enter-sleepy:var(--animate-coach-fade-in)]';

const ACTION_CLASS =
  '-mx-2 short:-mt-2 short:-mb-3 max-w-[calc(100%+1rem)] empty:hidden [&_button]:text-left [&_button]:whitespace-normal';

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
export function CoachScene({ band, coach, message, action, children }: CoachSceneProps) {
  const length = selectMessageLength(message);
  return (
    <div
      data-coach-scene
      className="flex flex-1 flex-col overflow-x-clip -mx-[calc(50vw-50%)] -mb-6"
    >
      <div className="relative z-3 w-full max-w-156 mx-auto px-4 roomy:px-6 [:is([data-band],:has([data-band]))~main:has([data-band])_&]:pt-2">
        {band}
      </div>
      <div className={GROUND_CLASS}>
        <div className={SKY_CLASS}>
          <CampfireScene />
        </div>
        <div className="relative flex flex-1 flex-col w-full max-w-xl mx-auto pt-2 short:pt-0">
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
