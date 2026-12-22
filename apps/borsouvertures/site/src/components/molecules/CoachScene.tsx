import type { ComponentType, ReactNode } from 'react';
import type { CoachStickHold } from '@/coach/coach-figure.core';
import { DISPLAY_CLASS, SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { SceneArcade } from '@/components/atoms/SceneArcade';
import { SceneGrenadine } from '@/components/atoms/SceneGrenadine';
import { SceneStickers } from '@/components/atoms/SceneStickers';
import { SceneVeillee } from '@/components/atoms/SceneVeillee';
import { useLook } from '@/theme/look.hook';
import type { LookId } from '@/theme/looks.utils';
import { type MessageLength, selectMessageLength } from './message-length.core';

interface CoachSceneProps {
  drawCoach: (stickPose: CoachStickHold) => ReactNode;
  message: string;
  action: ReactNode;
  points: number;
  children: ReactNode;
}

interface ScenePointsProps {
  points: number;
}

interface SceneLook {
  Scene: ComponentType;
  Points: ComponentType<ScenePointsProps>;
  stand: string;
  standRoom: string;
  coach: string;
  stickPose: CoachStickHold;
  bubble: string;
}

const LONGEST_WIDE_FIGURE = 3;

const FIGURE_CLASS =
  DISPLAY_CLASS +
  ' [--figure-width:26cqw] data-[long=true]:[--figure-width:18cqw] absolute left-2.5 bottom-20 text-[length:min(var(--text-giant),var(--figure-width),calc((100cqh-5.5rem)/0.82))] leading-[0.82] tabular-nums text-sheet origin-bottom-left animate-goal-number [@container_(max-height:10rem)]:hidden roomy:hidden';

function PointsFigure({ points }: ScenePointsProps) {
  return (
    <span
      aria-hidden="true"
      data-long={String(points).length > LONGEST_WIDE_FIGURE}
      className={FIGURE_CLASS}
    >
      {points}
    </span>
  );
}

const BUBBLE_CLASS =
  'relative z-2 flex flex-col items-start font-bold leading-[1.22] text-on-bubble [--color-ink:var(--color-on-bubble)] animate-say ';

const FILLED_BUBBLE_CLASS =
  BUBBLE_CLASS + 'bg-bubble border-(length:--border-card) border-outline shadow-bubble ';

const TAILED_BUBBLE_CLASS =
  FILLED_BUBBLE_CLASS +
  'mt-auto self-end mr-4 w-44 px-4 max-[22rem]:px-2.5 pt-3 pb-3.5 rounded-card before:absolute before:-left-2 before:bottom-7 ' +
  'before:size-5 before:rotate-45 before:rounded-sm before:bg-bubble ';

const SHORT_SCREEN_BUBBLE_CLASS = '[@media(max-height:46.25rem)]:mb-8';

const ACTION_CLASS =
  '-mx-2 max-w-[calc(100%+1rem)] empty:hidden [&_button]:text-left [&_button]:whitespace-normal';

const MESSAGE_CLASS_BY_LENGTH: Record<MessageLength, string> = {
  short: 'text-lg text-balance',
  long: 'text-base text-pretty',
};

const OPEN_STAND = { stand: 'contents', standRoom: 'contents' };

const LOOK_BY_ID: Record<LookId, SceneLook> = {
  veillee: {
    Scene: SceneVeillee,
    Points: EmptySlot,
    ...OPEN_STAND,
    coach: 'absolute z-1 left-5 bottom-5.5 w-41.5 max-[22rem]:w-27',
    stickPose: 'upright-left',
    bubble: TAILED_BUBBLE_CLASS + 'mb-34 max-[22rem]:mb-8 ' + SHORT_SCREEN_BUBBLE_CLASS,
  },
  arcade: {
    Scene: SceneArcade,
    Points: EmptySlot,
    ...OPEN_STAND,
    coach: 'absolute z-1 left-1 bottom-4 w-45.5 max-[22rem]:w-30',
    stickPose: 'upright-left',
    bubble: TAILED_BUBBLE_CLASS + 'mb-22 max-[22rem]:mb-8 ' + SHORT_SCREEN_BUBBLE_CLASS,
  },
  stickers: {
    Scene: SceneStickers,
    Points: EmptySlot,
    ...OPEN_STAND,
    coach: 'absolute z-1 left-4.5 bottom-1 w-44.5 max-[22rem]:w-29',
    stickPose: 'upright-left',
    bubble:
      FILLED_BUBBLE_CLASS +
      'mt-auto self-end mr-5 max-[22rem]:mr-3 mb-17 max-[22rem]:mb-8 w-40 max-[22rem]:w-44 px-3.5 max-[22rem]:px-2 py-3 ' +
      'rounded-3xl rounded-bl-md rotate-3 ' +
      SHORT_SCREEN_BUBBLE_CLASS,
  },
  grenadine: {
    Scene: SceneGrenadine,
    Points: PointsFigure,
    stand: 'relative flex-1 min-h-36',
    standRoom: 'absolute z-1 inset-0 [container-type:size]',
    coach: 'absolute right-6 bottom-2 w-[min(9rem,calc((100cqh-0.5rem)/1.45))] roomy:w-51.5',
    stickPose: 'upright-right',
    bubble: BUBBLE_CLASS + 'self-start ml-4.5 w-68',
  },
};

const SHEET_CLASS =
  SHEET_SCOPE_CLASS +
  ' relative flex flex-col gap-4 px-4 pt-4 pb-3 -mt-(--ground-lift) rounded-t-ground';

// @FollowsBlueprint molecule-presentational
export function CoachScene({ drawCoach, message, action, points, children }: CoachSceneProps) {
  const { lookId } = useLook();
  const {
    Scene,
    Points,
    stand,
    standRoom,
    coach: coachClass,
    stickPose,
    bubble,
  } = LOOK_BY_ID[lookId];
  return (
    <div className="flex flex-col overflow-x-clip min-h-[calc(100svh-var(--spacing-tab-bar)-env(safe-area-inset-bottom))] -mx-[calc(50vw-50%)] -mb-6 -mt-[calc(3rem+env(safe-area-inset-top))]">
      <div className="relative flex flex-1 flex-col min-h-72">
        <div className="absolute inset-0 overflow-hidden">
          <Scene />
        </div>
        <div className="relative flex flex-1 flex-col w-full max-w-xl mx-auto pt-[calc(env(safe-area-inset-top)+3.5rem)]">
          <div key={message} className={bubble}>
            <p className={MESSAGE_CLASS_BY_LENGTH[selectMessageLength(message)]}>{message}</p>
            <div className={ACTION_CLASS}>{action}</div>
          </div>
          <div className={stand}>
            <div className={standRoom}>
              <Points points={points} />
              <div className={coachClass}>
                <div className="origin-bottom animate-coach-in">{drawCoach(stickPose)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={SHEET_CLASS}>
        <div className="flex flex-col gap-4 w-full max-w-xl mx-auto">{children}</div>
      </div>
    </div>
  );
}
