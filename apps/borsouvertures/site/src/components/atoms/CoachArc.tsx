import { type ArcSide, describeArc } from '@/coach/coach-figure.core';

interface CoachArcProps {
  centerX: number;
  centerY: number;
  radius: number;
  part: number;
  side: ArcSide;
  color: string;
  strokeWidth: number;
  cap?: 'round' | 'butt';
}

// @FollowsBlueprint atom-plain
export function CoachArc({
  centerX,
  centerY,
  radius,
  part,
  side,
  color,
  strokeWidth,
  cap = 'round',
}: CoachArcProps) {
  const arc = describeArc(radius, part, side);
  return (
    <circle
      cx={centerX}
      cy={centerY}
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap={cap}
      strokeDasharray={arc.dashArray}
      transform={`rotate(${arc.turnDegrees} ${centerX} ${centerY})`}
    />
  );
}
