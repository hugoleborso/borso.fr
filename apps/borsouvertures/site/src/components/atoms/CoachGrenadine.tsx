import { useId } from 'react';
import { HEAD_TURN_BY_MOOD, selectJuiceDrop } from '@/coach/coach-figure.core';
import { COACH_PALETTES } from '@/coach/coach-palette.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachArms } from '@/components/atoms/CoachArms';
import { CoachFace } from '@/components/atoms/CoachFace';

const COLORS = COACH_PALETTES.grenadine;
const WAVE = { crests: 9, start: -36, step: 24 } as const;
const WAVE_CRESTS = Array.from(
  { length: WAVE.crests },
  (_unused, index) => WAVE.start + index * WAVE.step,
);

function Silhouette({ mood }: { mood: CoachMood }) {
  return (
    <>
      <polygon points="46,78 74,78 88,124 32,124" />
      <rect x={38} y={67} width={44} height={14} rx={7} />
      <rect x={20} y={117} width={80} height={25} rx={12} />
      <circle cx={60} cy={40} r={31} transform={HEAD_TURN_BY_MOOD[mood]} />
    </>
  );
}

function Straw({ color, strokeWidth }: { color: string; strokeWidth: number }) {
  return (
    <polyline
      points="68,40 84,-12 106,-16"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Juice({ goalPercent }: { goalPercent: number }) {
  return (
    <g
      className="transition-transform duration-(--motion-count) ease-out-quick motion-reduce:transition-none"
      style={{ transform: `translateY(${String(selectJuiceDrop(goalPercent))}px)` }}
    >
      <rect x={-20} y={68} width={160} height={180} fill={COLORS.juice} />
      <g fill={COLORS.juice} className="motion-safe:animate-coach-slosh">
        {WAVE_CRESTS.map((crest) => (
          <circle key={crest} cx={crest} cy={76} r={17} />
        ))}
      </g>
      <g fill={COLORS.fizz}>
        <circle cx={46} cy={128} r={3.4} className="motion-safe:animate-coach-fizz" />
        <circle
          cx={66}
          cy={112}
          r={2.6}
          className="[animation-delay:-800ms] motion-safe:animate-coach-fizz"
        />
        <circle
          cx={76}
          cy={130}
          r={3}
          className="[animation-delay:-1300ms] motion-safe:animate-coach-fizz"
        />
        <circle
          cx={56}
          cy={94}
          r={2.4}
          className="[animation-delay:-1800ms] motion-safe:animate-coach-fizz"
        />
      </g>
    </g>
  );
}

// @FollowsBlueprint atom-plain
export function CoachGrenadine({ mood, goalPercent }: { mood: CoachMood; goalPercent: number }) {
  const glassId = useId();
  return (
    <>
      <g transform={HEAD_TURN_BY_MOOD[mood]}>
        <g className="origin-[66px_30px] motion-safe:animate-coach-stir">
          <Straw color={COLORS.line} strokeWidth={16} />
          <Straw color={COLORS.straw} strokeWidth={8} />
        </g>
      </g>
      <CoachArms characterId="grenadine" mood={mood} color={COLORS.line} strokeWidth={17} />
      <CoachArms characterId="grenadine" mood={mood} color={COLORS.skin} strokeWidth={8} />
      <g fill={COLORS.line} stroke={COLORS.line} strokeWidth={10} strokeLinejoin="round">
        <Silhouette mood={mood} />
      </g>
      <g fill={COLORS.skin}>
        <Silhouette mood={mood} />
      </g>
      <clipPath id={glassId}>
        <Silhouette mood={mood} />
      </clipPath>
      <g clipPath={`url(#${glassId})`}>
        <Juice goalPercent={goalPercent} />
      </g>
      <g transform={HEAD_TURN_BY_MOOD[mood]}>
        <circle cx={41} cy={47} r={4.6} fill={COLORS.cheek} />
        <circle cx={80} cy={47} r={4.6} fill={COLORS.cheek} />
        <CoachFace characterId="grenadine" mood={mood} />
      </g>
    </>
  );
}
