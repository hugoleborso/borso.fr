import { useId } from 'react';

const VIEW_BOX_X = 148;
const VIEW_BOX_Y = 234;
const VIEW_BOX_WIDTH = 698;
const VIEW_BOX_HEIGHT = 470;
const VIEW_BOX = `${VIEW_BOX_X} ${VIEW_BOX_Y} ${VIEW_BOX_WIDTH} ${VIEW_BOX_HEIGHT}`;
const HEIGHT_PER_WIDTH = VIEW_BOX_HEIGHT / VIEW_BOX_WIDTH;
const RIDGE_POINTS =
  '160 458 170 459 180 460 190 459 200 459 210 459 220 458 230 457 240 455 250 453 260 450 270 445 280 437 290 429 300 420 310 413 320 406 330 399 340 391 350 383 360 375 370 369 380 362 390 354 400 346 410 341 420 340 430 343 440 347 450 351 460 354 470 357 480 363 490 368 500 372 510 376 520 380 530 384 540 388 550 389 560 389 570 392 580 395 590 399 600 403 610 407 620 411 630 415 640 420 650 423 660 427 670 430 680 434 690 438 700 442 710 445 720 448 730 450 740 449 750 447 760 446 770 446 780 450 790 455 800 459 810 461 820 462 830 463 833 463';
const RIDGE_PATH = `M${RIDGE_POINTS}`;
const BELOW_RIDGE_PATH = `M140 458 L${RIDGE_POINTS} L850 463 V720 H140 Z`;
const ABOVE_RIDGE_PATH = `M140 458 L${RIDGE_POINTS} L850 463 V220 H140 Z`;
const RIDGE_STROKE_WIDTH = 12;
const LETTER_GAP_BELOW_RIDGE = 27.5;
const OUTLINE_GAP_ABOVE_RIDGE = 23.5;

interface Letter {
  readonly left: number;
  readonly shadeTop: number;
}

const LETTERS: readonly Letter[] = [
  { left: 247, shadeTop: 481 },
  { left: 425, shadeTop: 398 },
  { left: 604, shadeTop: 459 },
];
const STEM_WIDTH = 74;
const LETTER_WIDTH = 167;
const STEM_TOP = 330;
const FOOT_TOP = 512;
const BASELINE = 567;
const OUTLINE_TOP = 242;
const OUTLINE_INSET = 1.5;
const OUTLINE_STROKE_WIDTH = 6;
const REFLECTION_TOP = 571;
const REFLECTION_FOOT_BOTTOM = 593;
const REFLECTION_BOTTOM = VIEW_BOX_Y + VIEW_BOX_HEIGHT;
const REFLECTION_TOP_OPACITY = 0.8;
const RIPPLE_SCALE = 20;
const RIPPLE_REACH = 10;

function letterPath(left: number): string {
  return `M${left} ${STEM_TOP} H${left + STEM_WIDTH} V${FOOT_TOP} H${left + LETTER_WIDTH} V${BASELINE} H${left} Z`;
}

function outlinePath(left: number): string {
  return `M${left + OUTLINE_INSET} ${FOOT_TOP} V${OUTLINE_TOP} H${left + STEM_WIDTH - OUTLINE_INSET} V${FOOT_TOP}`;
}

function reflectionPath(left: number): string {
  return `M${left} ${REFLECTION_TOP - RIPPLE_REACH} H${left + LETTER_WIDTH} V${REFLECTION_FOOT_BOTTOM} H${left + STEM_WIDTH} V${REFLECTION_BOTTOM} H${left} Z`;
}

const OUTLINES_PATH = LETTERS.map(({ left }) => outlinePath(left)).join(' ');
const REFLECTION_PATH = LETTERS.map(({ left }) => reflectionPath(left)).join(' ');

interface BrandLogoProps {
  readonly width: number;
  readonly label: string;
}

// @AssetSource operator-supplied-last-loop-lepin-logo own-work-traced-from-the-operator-png
// @FollowsBlueprint atom-plain
export function BrandLogo({ width, label }: BrandLogoProps) {
  const id = useId();
  const gradientId = `${id}-gradient`;
  const fadeId = `${id}-fade`;
  const belowId = `${id}-below`;
  const aboveId = `${id}-above`;
  const waterId = `${id}-water`;
  const maskId = `${id}-mask`;
  const rippleId = `${id}-ripple`;
  return (
    <svg
      viewBox={VIEW_BOX}
      width={width}
      height={Math.round(width * HEIGHT_PER_WIDTH)}
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <defs>
        {LETTERS.map(({ left, shadeTop }) => (
          <linearGradient
            key={left}
            id={`${gradientId}-${left}`}
            x1="0"
            y1={shadeTop}
            x2="0"
            y2={BASELINE}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="var(--color-bark)" />
            <stop offset="1" stopColor="var(--color-moss)" />
          </linearGradient>
        ))}
        <linearGradient
          id={fadeId}
          x1="0"
          y1={REFLECTION_TOP}
          x2="0"
          y2={REFLECTION_BOTTOM}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#fff" stopOpacity={REFLECTION_TOP_OPACITY} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={belowId}>
          <path d={BELOW_RIDGE_PATH} transform={`translate(0 ${LETTER_GAP_BELOW_RIDGE})`} />
        </clipPath>
        <clipPath id={aboveId}>
          <path d={ABOVE_RIDGE_PATH} transform={`translate(0 ${-OUTLINE_GAP_ABOVE_RIDGE})`} />
        </clipPath>
        <clipPath id={waterId}>
          <rect
            x={VIEW_BOX_X}
            y={REFLECTION_TOP}
            width={VIEW_BOX_WIDTH}
            height={REFLECTION_BOTTOM - REFLECTION_TOP}
          />
        </clipPath>
        <mask id={maskId}>
          <rect
            x={VIEW_BOX_X}
            y={REFLECTION_TOP}
            width={VIEW_BOX_WIDTH}
            height={REFLECTION_BOTTOM - REFLECTION_TOP}
            fill={`url(#${fadeId})`}
          />
        </mask>
        <filter id={rippleId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.004 0.09"
            numOctaves="2"
            seed="4"
            result="noise"
          />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={RIPPLE_SCALE} />
        </filter>
      </defs>
      <path
        d={OUTLINES_PATH}
        fill="none"
        stroke="var(--color-ink-mute)"
        strokeWidth={OUTLINE_STROKE_WIDTH}
        clipPath={`url(#${aboveId})`}
      />
      <g clipPath={`url(#${belowId})`}>
        {LETTERS.map(({ left }) => (
          <path key={left} d={letterPath(left)} fill={`url(#${gradientId}-${left})`} />
        ))}
      </g>
      <path
        d={RIDGE_PATH}
        fill="none"
        stroke="var(--color-rust)"
        strokeWidth={RIDGE_STROKE_WIDTH}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <g clipPath={`url(#${waterId})`} mask={`url(#${maskId})`}>
        <path d={REFLECTION_PATH} fill="var(--color-moss)" filter={`url(#${rippleId})`} />
      </g>
    </svg>
  );
}
