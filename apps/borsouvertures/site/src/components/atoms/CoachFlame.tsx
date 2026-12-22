import { useId } from 'react';
import { type CoachStickHold, HEAD_TURN_BY_MOOD, STICK_BY_MOOD } from '@/coach/coach-figure.core';
import { COACH_PALETTES } from '@/coach/coach-palette.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachArms } from '@/components/atoms/CoachArms';
import { CoachFace } from '@/components/atoms/CoachFace';

const COLORS = COACH_PALETTES.flame;

interface CoachFlameProps {
  mood: CoachMood;
  stickPose: CoachStickHold;
}

const MIRROR_BY_STICK_POSE = {
  leaning: undefined,
  'upright-left': 'translate(120 0) scale(-1 1)',
  'upright-right': undefined,
} as const satisfies Record<CoachStickHold, string | undefined>;

const LEAN_BY_STICK_POSE = {
  leaning: 1,
  'upright-left': 0,
  'upright-right': 0,
} as const satisfies Record<CoachStickHold, number>;

function Torso() {
  return (
    <>
      <polygon points="48,78 72,78 84,122 36,122" />
      <rect x={38} y={68} width={44} height={13} rx={6.5} />
      <rect x={22} y={119} width={76} height={23} rx={11} />
    </>
  );
}

function MarshmallowStick({ mood, stickPose }: CoachFlameProps) {
  const { offsetX, offsetY, turnDegrees } = STICK_BY_MOOD[mood];
  const lean = turnDegrees * LEAN_BY_STICK_POSE[stickPose];
  return (
    <g transform={`translate(${offsetX} ${offsetY}) rotate(${lean} 104 88)`}>
      <g className="origin-[104px_88px] motion-safe:animate-coach-stick">
        <line
          x1={104}
          y1={96}
          x2={112}
          y2={22}
          stroke={COLORS.line}
          strokeWidth={3.6}
          strokeLinecap="round"
        />
        <g transform="rotate(8 111 14)">
          <rect x={101} y={2} width={21} height={25} rx={8} fill={COLORS.marshmallow} />
          <rect x={101} y={18} width={21} height={9} rx={4.5} fill={COLORS.toasted} />
        </g>
      </g>
    </g>
  );
}

function FireHead() {
  return (
    <>
      <g fill={COLORS.outerFire} className="origin-[36px_58px] motion-safe:animate-coach-lick-side">
        <circle cx={36} cy={46.48} r={11.52} />
        <polygon points="36,23.44 45.976,40.72 26.024,40.72" />
      </g>
      <g fill={COLORS.outerFire} className="origin-[60px_70px] motion-safe:animate-coach-lick">
        <circle cx={60} cy={38.8} r={31.2} />
        <polygon points="60,-23.6 87.019,23.2 32.981,23.2" />
      </g>
      <g
        fill={COLORS.middleFire}
        className="origin-[60px_69px] motion-safe:animate-coach-lick-back"
      >
        <circle cx={60} cy={46.28} r={22.72} />
        <polygon points="60,0.84 79.676,34.92 40.324,34.92" />
      </g>
      <g fill={COLORS.innerFire}>
        <circle cx={60} cy={52.32} r={15.68} />
        <polygon points="60,20.96 73.579,44.48 46.421,44.48" />
      </g>
    </>
  );
}

// @FollowsBlueprint atom-plain
export function CoachFlame({ mood, stickPose }: CoachFlameProps) {
  const torsoId = useId();
  return (
    <g transform={MIRROR_BY_STICK_POSE[stickPose]}>
      <g fill={COLORS.skin}>
        <Torso />
      </g>
      <clipPath id={torsoId}>
        <Torso />
      </clipPath>
      <g clipPath={`url(#${torsoId})`} fill={COLORS.shade}>
        <rect x={66} y={60} width={50} height={90} opacity={0.55} />
        <rect x={20} y={133} width={80} height={12} />
        <rect x={38} y={76} width={44} height={6} />
        <rect x={30} y={98} width={60} height={7} fill={COLORS.belt} />
      </g>
      <MarshmallowStick mood={mood} stickPose={stickPose} />
      <CoachArms characterId="flame" mood={mood} color={COLORS.skin} strokeWidth={10} />
      <g transform={HEAD_TURN_BY_MOOD[mood]}>
        <FireHead />
        <CoachFace characterId="flame" mood={mood} />
      </g>
    </g>
  );
}
