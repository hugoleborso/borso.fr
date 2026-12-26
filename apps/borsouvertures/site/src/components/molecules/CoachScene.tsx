import type { ReactNode } from 'react';
import { CampfireScene } from '@/components/atoms/CampfireScene';
import { CampfireStars } from '@/components/atoms/CampfireStars';
import { SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';

interface CoachSceneProps {
  band: ReactNode;
  coach: ReactNode;
  message: string;
  action: ReactNode;
  children: ReactNode;
}

const GROUND_CLASS =
  'relative flex flex-1 flex-col min-h-47 short:min-h-42 tight:min-h-0 [body:has([data-band])_&]:min-h-0 ' +
  'sideways:col-start-1 sideways:row-start-1 sideways:row-span-2 sideways:min-h-0 sideways:pl-[env(safe-area-inset-left)]';

const SKY_CLASS =
  'absolute inset-x-0 bottom-0 -top-[calc(3rem+env(safe-area-inset-top))] [clip-path:inset(-20rem_0_0_0)]';

const STARS_CLASS =
  'absolute inset-0 [body:has([data-band])_&]:hidden [mask-image:linear-gradient(to_bottom,transparent_calc(3rem+env(safe-area-inset-top)),black_calc(4rem+env(safe-area-inset-top)))]';

const BUBBLE_CLASS =
  'relative z-2 flex flex-col items-start mt-auto self-end mr-4 w-50 px-3.5 max-[22rem]:px-2.5 pt-3 pb-3.5 tight:py-2 ' +
  'mb-34 has-[button]:mb-20 [body:has([data-band])_&]:hidden max-[22rem]:mb-8 short:mb-8 short:has-[button]:mb-7 tight:has-[button]:mb-7 short:w-52 max-[22rem]:short:w-48 rounded-card bg-bubble shadow-bubble ' +
  'sideways:w-[calc(100%-7.5rem)] ' +
  'text-base text-pretty font-bold tight:leading-tight text-on-bubble [--color-ink:var(--color-on-bubble)] animate-say ' +
  'before:absolute before:-left-2 before:bottom-7 tight:before:bottom-4.5 before:size-5 before:rotate-45 before:rounded-sm before:bg-bubble';

const COACH_ROOM_CLASS =
  'absolute inset-0 z-1 pointer-events-none [container:coach-room/size] [body:has([data-band])_&]:contents [body:has([data-band])_&]:tight:block';

const COACH_CLASS =
  '[@container_coach-room_(height<3.5rem)]:hidden absolute z-1 left-5 bottom-5.5 w-[min(var(--widest-coach),70cqh-1.85rem)] [--widest-coach:10.375rem] short:[--widest-coach:7.5rem] max-[22rem]:[--widest-coach:6.75rem] short:left-3 short:bottom-8 sideways:[--widest-coach:5.5rem] ' +
  '[body:has([data-band])_&]:relative [body:has([data-band])_&]:inset-auto [body:has([data-band])_&]:mt-auto [body:has([data-band])_&]:mx-auto [body:has([data-band])_&]:mb-5 [body:has([data-band])_&]:pt-3 [body:has([data-band])_&]:w-27 ' +
  '[:is([data-band],:has([data-band]))~main:has([data-band])_&]:short:w-20' +
  ' [body:has([data-band])_&_*]:animate-none ' +
  '[body:has([data-band])_&]:tight:absolute [body:has([data-band])_&]:tight:inset-x-0 [body:has([data-band])_&]:tight:bottom-7 [body:has([data-band])_&]:tight:mb-0 [body:has([data-band])_&]:tight:pt-0 ' +
  '[:is([data-band],:has([data-band]))~main:has([data-band])_&]:tight:w-[min(5rem,86cqh-1.75rem)] [body:has([data-band])_&]:tight:w-[min(5rem,86cqh-1.75rem)]';

const ACTION_CLASS =
  '-mx-2 short:-mt-2 sideways:mt-0 short:-mb-3 max-w-[calc(100%+1rem)] empty:hidden [&_button]:text-left [&_button]:whitespace-normal';

const SHEET_CLASS =
  SHEET_SCOPE_CLASS +
  ' relative flex flex-col px-4 pt-4 pb-3 short:pt-3 tight:pt-2 tight:pb-1.5 -mt-(--ground-lift) rounded-t-ground ' +
  '[:is([data-band],:has([data-band]))~main:has([data-band])_&]:tight:pt-1 ' +
  'sideways:col-start-2 sideways:row-start-1 sideways:row-span-2 sideways:mt-0 sideways:justify-center sideways:py-1.5 sideways:pr-[max(1rem,env(safe-area-inset-right))] sideways:rounded-tr-none';

const SCENE_CLASS =
  'flex flex-1 flex-col overflow-x-clip -mx-[calc(50vw-50%)] -mb-6 ' +
  'sideways:grid sideways:grid-cols-[minmax(17rem,2fr)_minmax(0,3fr)] sideways:grid-rows-[auto_1fr]';

const BAND_CLASS =
  'relative z-3 w-full max-w-156 mx-auto px-4 roomy:px-6 [:is([data-band],:has([data-band]))~main:has([data-band])_&]:pt-2 ' +
  'sideways:col-start-1 sideways:row-start-1 sideways:pl-[max(1rem,env(safe-area-inset-left))]';

const CONTENT_CLASS =
  'flex flex-col gap-4 short:gap-2.5 tight:gap-1.5 w-full max-w-xl mx-auto ' +
  '[:is([data-band],:has([data-band]))~main:has([data-band])_&]:tight:gap-1 ' +
  'sideways:grid sideways:grid-cols-[fit-content(42%)_minmax(0,1fr)] sideways:items-center sideways:gap-x-5 sideways:gap-y-1.5 sideways:max-w-none';

// @FollowsBlueprint molecule-presentational
export function CoachScene({ band, coach, message, action, children }: CoachSceneProps) {
  return (
    <div data-coach-scene className={SCENE_CLASS}>
      <div className={BAND_CLASS}>{band}</div>
      <div className={GROUND_CLASS}>
        <div className={SKY_CLASS}>
          <div className={STARS_CLASS}>
            <CampfireStars />
          </div>
          <div className="relative size-full">
            <CampfireScene />
          </div>
        </div>
        <div className="relative flex flex-1 flex-col w-full max-w-xl mx-auto pt-2 short:pt-0">
          <div key={message} className={BUBBLE_CLASS}>
            <p>{message}</p>
            <div className={ACTION_CLASS}>{action}</div>
          </div>
          <div className={COACH_ROOM_CLASS}>
            <div className={COACH_CLASS}>
              <div className="origin-bottom animate-coach-in">{coach}</div>
            </div>
          </div>
        </div>
      </div>
      <div className={SHEET_CLASS}>
        <div className={CONTENT_CLASS}>{children}</div>
      </div>
    </div>
  );
}
