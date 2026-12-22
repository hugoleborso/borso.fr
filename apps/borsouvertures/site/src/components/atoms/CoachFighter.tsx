import { useId } from 'react';
import { HEAD_TURN_BY_MOOD } from '@/coach/coach-figure.core';
import { COACH_PALETTES } from '@/coach/coach-palette.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachArms } from '@/components/atoms/CoachArms';
import { CoachFace } from '@/components/atoms/CoachFace';

const COLORS = COACH_PALETTES.fighter;

// @FollowsBlueprint atom-plain
export function CoachFighter({ mood }: { mood: CoachMood }) {
  const headId = useId();
  return (
    <>
      <g fill={COLORS.skin} stroke={COLORS.line} strokeWidth={10} strokeLinejoin="round">
        <polygon points="48,78 72,78 84,122 36,122" />
        <rect x={38} y={68} width={44} height={13} rx={6.5} />
        <rect x={22} y={119} width={76} height={23} rx={11} />
      </g>
      <CoachArms characterId="fighter" mood={mood} color={COLORS.line} strokeWidth={17} />
      <CoachArms characterId="fighter" mood={mood} color={COLORS.skin} strokeWidth={9} />
      <polygon points="48,78 72,78 84,122 36,122" fill={COLORS.cloth} />
      <polygon points="42.6,98 77.4,98 80.2,108 39.8,108" fill={COLORS.accent} />
      <rect x={22} y={119} width={76} height={23} rx={11} fill={COLORS.skin} />
      <rect x={38} y={68} width={44} height={13} rx={6.5} fill={COLORS.skin} />
      <rect x={22} y={131} width={76} height={11} rx={5.5} fill={COLORS.shade} />
      <rect x={38} y={75} width={44} height={6} rx={3} fill={COLORS.shade} />
      <g transform={HEAD_TURN_BY_MOOD[mood]}>
        <g
          fill={COLORS.cloth}
          stroke={COLORS.line}
          strokeWidth={5}
          className="origin-[88px_24px] motion-safe:animate-coach-headband"
        >
          <rect x={84} y={18} width={34} height={11} rx={4} transform="rotate(-24 88 24)" />
          <rect x={84} y={20} width={28} height={11} rx={4} transform="rotate(16 88 24)" />
        </g>
        <circle cx={60} cy={40} r={33.5} fill={COLORS.line} />
        <circle cx={60} cy={40} r={31} fill={COLORS.skin} />
        <clipPath id={headId}>
          <circle cx={60} cy={40} r={31} />
        </clipPath>
        <g clipPath={`url(#${headId})`}>
          <rect x={20} y={16} width={80} height={17} fill={COLORS.line} />
          <rect x={20} y={18.5} width={80} height={12} fill={COLORS.cloth} />
        </g>
        <circle cx={60} cy={24.5} r={4.6} fill={COLORS.accent} />
        <CoachFace characterId="fighter" mood={mood} />
      </g>
    </>
  );
}
