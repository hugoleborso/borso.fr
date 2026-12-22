import type { ReactNode } from 'react';
import type { CoachCharacterId } from '@/coach/coach-character.core';
import { COACH_FACES, type CoachFaceShape } from '@/coach/coach-figure.core';
import { COACH_PALETTES } from '@/coach/coach-palette.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachArc } from '@/components/atoms/CoachArc';

const SHINE = { offsetX: 0.3, offsetY: 0.35, radius: 0.36 } as const;
const LAUGH_DROP = 3;
const CLOSED_LIFT = 2;
const BROW = { outerReach: 7, innerReach: 4 } as const;
const HALF = 0.5;
const FROWN_DROP = 1.6;
const YAWN_DROP = 6;

interface FacePartProps {
  shape: CoachFaceShape;
  line: string;
  shine: string;
}

function OpenEyes({ shape, line, shine }: FacePartProps) {
  return (
    <g className="origin-center [transform-box:fill-box] motion-safe:animate-coach-blink">
      {[shape.leftEye, shape.rightEye].map((eye) => (
        <g key={eye}>
          <ellipse
            cx={eye}
            cy={shape.eyeLevel}
            rx={shape.eyeWidth}
            ry={shape.eyeHeight}
            fill={line}
          />
          <circle
            cx={eye + shape.eyeWidth * SHINE.offsetX}
            cy={shape.eyeLevel - shape.eyeHeight * SHINE.offsetY}
            r={shape.eyeWidth * SHINE.radius}
            fill={shine}
          />
        </g>
      ))}
    </g>
  );
}

function LaughingEyes({ shape, line }: FacePartProps) {
  return [shape.leftEye, shape.rightEye].map((eye) => (
    <CoachArc
      key={eye}
      centerX={eye}
      centerY={shape.eyeLevel + LAUGH_DROP}
      radius={5.4}
      part={0.44}
      side="top"
      color={line}
      strokeWidth={shape.strokeWidth}
    />
  ));
}

function ClosedEyes({ shape, line }: FacePartProps) {
  return [shape.leftEye, shape.rightEye].map((eye) => (
    <CoachArc
      key={eye}
      centerX={eye}
      centerY={shape.eyeLevel - CLOSED_LIFT}
      radius={5.4}
      part={0.4}
      side="bottom"
      color={line}
      strokeWidth={shape.strokeWidth}
    />
  ));
}

function Brows({
  shape,
  line,
  outerRise,
  innerRise,
}: Pick<FacePartProps, 'shape' | 'line'> & { outerRise: number; innerRise: number }) {
  return (
    <g stroke={line} strokeWidth={shape.strokeWidth} strokeLinecap="round">
      <line
        x1={shape.leftEye - BROW.outerReach}
        y1={shape.eyeLevel - outerRise}
        x2={shape.leftEye + BROW.innerReach}
        y2={shape.eyeLevel - innerRise}
      />
      <line
        x1={shape.rightEye + BROW.outerReach}
        y1={shape.eyeLevel - outerRise}
        x2={shape.rightEye - BROW.innerReach}
        y2={shape.eyeLevel - innerRise}
      />
    </g>
  );
}

function FierceBrows({ shape, line }: FacePartProps) {
  return <Brows shape={shape} line={line} outerRise={7.4} innerRise={5} />;
}

function AnxiousBrows({ shape, line }: FacePartProps) {
  return <Brows shape={shape} line={line} outerRise={7.6} innerRise={11} />;
}

function Smile({ shape, line }: FacePartProps) {
  return (
    <CoachArc
      centerX={shape.mouthX}
      centerY={shape.mouthLevel}
      radius={shape.mouthRadius}
      part={shape.mouthPart}
      side="bottom"
      color={line}
      strokeWidth={shape.strokeWidth}
    />
  );
}

function OpenLaugh({ shape, line }: FacePartProps) {
  return (
    <CoachArc
      centerX={shape.mouthX}
      centerY={shape.mouthLevel + 1}
      radius={shape.mouthRadius * HALF}
      part={0.5}
      side="bottom"
      color={line}
      strokeWidth={shape.mouthRadius}
      cap="butt"
    />
  );
}

function Frown({ shape, line }: FacePartProps) {
  return (
    <CoachArc
      centerX={shape.mouthX}
      centerY={shape.mouthLevel + shape.mouthRadius * FROWN_DROP}
      radius={shape.mouthRadius}
      part={0.3}
      side="top"
      color={line}
      strokeWidth={shape.strokeWidth}
    />
  );
}

function Yawn({ shape, line }: FacePartProps) {
  return (
    <ellipse
      cx={shape.mouthX}
      cy={shape.mouthLevel + YAWN_DROP}
      rx={3}
      ry={4}
      fill={line}
      className="origin-center [transform-box:fill-box] motion-safe:animate-coach-yawn"
    />
  );
}

const EXPRESSION_BY_MOOD = {
  calm: (part) => (
    <>
      <OpenEyes {...part} />
      <Smile {...part} />
    </>
  ),
  happy: (part) => (
    <>
      <LaughingEyes {...part} />
      <OpenLaugh {...part} />
    </>
  ),
  'fired-up': (part) => (
    <>
      <OpenEyes {...part} />
      <FierceBrows {...part} />
      <OpenLaugh {...part} />
    </>
  ),
  worried: (part) => (
    <>
      <OpenEyes {...part} />
      <AnxiousBrows {...part} />
      <Frown {...part} />
    </>
  ),
  proud: (part) => (
    <>
      <LaughingEyes {...part} />
      <Smile {...part} />
    </>
  ),
  sleepy: (part) => (
    <>
      <ClosedEyes {...part} />
      <Yawn {...part} />
    </>
  ),
} as const satisfies Record<CoachMood, (part: FacePartProps) => ReactNode>;

const FIGHTER_EXPRESSION_BY_MOOD = {
  ...EXPRESSION_BY_MOOD,
  calm: (part) => (
    <>
      <OpenEyes {...part} />
      <FierceBrows {...part} />
      <Smile {...part} />
    </>
  ),
} as const satisfies Record<CoachMood, (part: FacePartProps) => ReactNode>;

const EXPRESSIONS_BY_CHARACTER = {
  fighter: FIGHTER_EXPRESSION_BY_MOOD,
  crown: EXPRESSION_BY_MOOD,
  flame: EXPRESSION_BY_MOOD,
  grenadine: EXPRESSION_BY_MOOD,
} as const satisfies Record<
  CoachCharacterId,
  Record<CoachMood, (part: FacePartProps) => ReactNode>
>;

interface CoachFaceProps {
  characterId: CoachCharacterId;
  mood: CoachMood;
}

// @FollowsBlueprint atom-lookup-variants
export function CoachFace({ characterId, mood }: CoachFaceProps) {
  const { line, shine } = COACH_PALETTES[characterId];
  return EXPRESSIONS_BY_CHARACTER[characterId][mood]({
    shape: COACH_FACES[characterId],
    line,
    shine,
  });
}
