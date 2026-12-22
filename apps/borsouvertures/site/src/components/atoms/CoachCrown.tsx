import { HEAD_TURN_BY_MOOD } from '@/coach/coach-figure.core';
import { COACH_PALETTES } from '@/coach/coach-palette.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachArms } from '@/components/atoms/CoachArms';
import { CoachFace } from '@/components/atoms/CoachFace';

const COLORS = COACH_PALETTES.crown;
const CROWN_TIPS = [
  { x: 28, y: -6.2 },
  { x: 60, y: -13 },
  { x: 92, y: -6.2 },
] as const;
const TIP_STROKE_SHARE = 0.8;
const CROWN_CLASS_BY_MOOD = {
  calm: 'origin-[60px_24px] motion-safe:animate-coach-crown-tip',
  happy: 'origin-[60px_24px] motion-safe:animate-coach-crown-tip',
  'fired-up': 'origin-[60px_24px] motion-safe:animate-coach-crown-tip',
  worried: 'origin-[60px_24px] motion-safe:animate-coach-crown-tip',
  proud: 'origin-[60px_24px] motion-safe:animate-coach-crown-toss',
  sleepy: 'origin-[60px_24px]',
} as const satisfies Record<CoachMood, string>;

function Silhouette({
  mood,
  fill,
  stroke,
  strokeWidth,
}: {
  mood: CoachMood;
  fill: string;
  stroke: string;
  strokeWidth: number;
}) {
  return (
    <g fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round">
      <polygon points="48,78 72,78 84,122 36,122" />
      <rect x={38} y={68} width={44} height={13} rx={6.5} />
      <rect x={22} y={119} width={76} height={23} rx={11} />
      <circle cx={60} cy={40} r={31} transform={HEAD_TURN_BY_MOOD[mood]} />
    </g>
  );
}

function Crown({
  mood,
  fill,
  stroke,
  strokeWidth,
}: {
  mood: CoachMood;
  fill: string;
  stroke: string;
  strokeWidth: number;
}) {
  return (
    <g transform={HEAD_TURN_BY_MOOD[mood]}>
      <g className={CROWN_CLASS_BY_MOOD[mood]}>
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          transform="rotate(-14 60 20)"
        >
          <polygon points="31.84,22 28,-5.2 45.28,7.72 60,-12 74.72,7.72 92,-5.2 88.16,22" />
          {CROWN_TIPS.map((tip) => (
            <circle
              key={tip.x}
              cx={tip.x}
              cy={tip.y}
              r={4.8}
              strokeWidth={strokeWidth * TIP_STROKE_SHARE}
            />
          ))}
          <circle cx={60} cy={13} r={4} fill={COLORS.base} stroke="none" />
        </g>
      </g>
    </g>
  );
}

// @FollowsBlueprint atom-plain
export function CoachCrown({ mood }: { mood: CoachMood }) {
  return (
    <>
      <Silhouette mood={mood} fill={COLORS.halo} stroke={COLORS.halo} strokeWidth={24} />
      <CoachArms characterId="crown" mood={mood} color={COLORS.halo} strokeWidth={30} />
      <Crown mood={mood} fill={COLORS.halo} stroke={COLORS.halo} strokeWidth={22} />
      <Silhouette mood={mood} fill={COLORS.skin} stroke={COLORS.line} strokeWidth={10} />
      <CoachArms characterId="crown" mood={mood} color={COLORS.line} strokeWidth={18} />
      <Silhouette mood={mood} fill={COLORS.skin} stroke="none" strokeWidth={0} />
      <CoachArms characterId="crown" mood={mood} color={COLORS.skin} strokeWidth={9} />
      <rect x={22} y={119} width={76} height={23} rx={11} fill={COLORS.base} />
      <rect x={38} y={68} width={44} height={13} rx={6.5} fill={COLORS.gold} />
      <g transform={HEAD_TURN_BY_MOOD[mood]}>
        <circle cx={42} cy={54} r={5} fill={COLORS.cheek} />
        <circle cx={80} cy={54} r={5} fill={COLORS.cheek} />
        <CoachFace characterId="crown" mood={mood} />
      </g>
      <Crown mood={mood} fill={COLORS.gold} stroke={COLORS.line} strokeWidth={5} />
    </>
  );
}
