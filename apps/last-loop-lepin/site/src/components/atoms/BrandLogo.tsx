import { useId } from 'react';

const VIEW_BOX_WIDTH = 172;
const VIEW_BOX_HEIGHT = 128;
const HEIGHT_PER_WIDTH = VIEW_BOX_HEIGHT / VIEW_BOX_WIDTH;
const OUTLINE_STROKE_WIDTH = 1.3;
const VIEW_BOX = `14 32 ${VIEW_BOX_WIDTH} ${VIEW_BOX_HEIGHT}`;
const RIDGE_PATH =
  'M24.0,66.8 L25.9,67.0 L27.8,67.4 L29.7,67.4 L31.6,67.2 L33.5,67.0 L35.4,67.3 L37.3,67.2 L39.2,66.8 L41.1,66.3 L43.0,66.0 L44.9,65.7 L46.8,65.3 L48.7,64.2 L50.6,62.6 L52.5,61.0 L54.4,59.4 L56.3,57.9 L58.2,56.3 L60.1,55.0 L62.0,53.8 L63.9,52.4 L65.8,50.7 L67.7,49.1 L69.6,47.7 L71.5,46.8 L73.4,45.5 L75.3,43.9 L77.2,42.3 L79.1,41.0 L81.0,40.1 L82.9,40.0 L84.8,40.8 L86.7,41.7 L88.6,42.5 L90.5,43.1 L92.4,43.6 L94.3,44.2 L96.2,45.2 L98.1,46.3 L100.0,47.1 L101.9,47.9 L103.8,48.6 L105.7,49.4 L107.6,50.4 L109.5,51.0 L111.4,51.2 L113.3,51.1 L115.2,51.4 L117.1,52.0 L119.0,52.6 L120.9,53.3 L122.8,54.2 L124.7,55.0 L126.6,55.7 L128.5,56.4 L130.4,57.3 L132.3,58.1 L134.2,58.9 L136.1,59.7 L138.0,60.3 L139.9,60.9 L141.8,61.6 L143.7,62.4 L145.6,63.0 L147.5,63.6 L149.4,64.2 L151.3,64.8 L153.2,65.3 L155.1,65.1 L157.0,64.5 L158.9,64.1 L160.8,63.9 L162.7,64.4 L164.6,65.3 L166.5,66.3 L168.4,67.0 L170.3,67.5 L172.2,67.8 L174.1,68.0 L176.0,68.0';
const BELOW_RIDGE_PATH =
  'M0,66.8 L24.0,66.8 L25.9,67.0 L27.8,67.4 L29.7,67.4 L31.6,67.2 L33.5,67.0 L35.4,67.3 L37.3,67.2 L39.2,66.8 L41.1,66.3 L43.0,66.0 L44.9,65.7 L46.8,65.3 L48.7,64.2 L50.6,62.6 L52.5,61.0 L54.4,59.4 L56.3,57.9 L58.2,56.3 L60.1,55.0 L62.0,53.8 L63.9,52.4 L65.8,50.7 L67.7,49.1 L69.6,47.7 L71.5,46.8 L73.4,45.5 L75.3,43.9 L77.2,42.3 L79.1,41.0 L81.0,40.1 L82.9,40.0 L84.8,40.8 L86.7,41.7 L88.6,42.5 L90.5,43.1 L92.4,43.6 L94.3,44.2 L96.2,45.2 L98.1,46.3 L100.0,47.1 L101.9,47.9 L103.8,48.6 L105.7,49.4 L107.6,50.4 L109.5,51.0 L111.4,51.2 L113.3,51.1 L115.2,51.4 L117.1,52.0 L119.0,52.6 L120.9,53.3 L122.8,54.2 L124.7,55.0 L126.6,55.7 L128.5,56.4 L130.4,57.3 L132.3,58.1 L134.2,58.9 L136.1,59.7 L138.0,60.3 L139.9,60.9 L141.8,61.6 L143.7,62.4 L145.6,63.0 L147.5,63.6 L149.4,64.2 L151.3,64.8 L153.2,65.3 L155.1,65.1 L157.0,64.5 L158.9,64.1 L160.8,63.9 L162.7,64.4 L164.6,65.3 L166.5,66.3 L168.4,67.0 L170.3,67.5 L172.2,67.8 L174.1,68.0 L176.0,68.0 L200,68.0 L200,200 L0,200 Z';
const ABOVE_RIDGE_PATH =
  'M0,0 L0,66.8 L24.0,66.8 L25.9,67.0 L27.8,67.4 L29.7,67.4 L31.6,67.2 L33.5,67.0 L35.4,67.3 L37.3,67.2 L39.2,66.8 L41.1,66.3 L43.0,66.0 L44.9,65.7 L46.8,65.3 L48.7,64.2 L50.6,62.6 L52.5,61.0 L54.4,59.4 L56.3,57.9 L58.2,56.3 L60.1,55.0 L62.0,53.8 L63.9,52.4 L65.8,50.7 L67.7,49.1 L69.6,47.7 L71.5,46.8 L73.4,45.5 L75.3,43.9 L77.2,42.3 L79.1,41.0 L81.0,40.1 L82.9,40.0 L84.8,40.8 L86.7,41.7 L88.6,42.5 L90.5,43.1 L92.4,43.6 L94.3,44.2 L96.2,45.2 L98.1,46.3 L100.0,47.1 L101.9,47.9 L103.8,48.6 L105.7,49.4 L107.6,50.4 L109.5,51.0 L111.4,51.2 L113.3,51.1 L115.2,51.4 L117.1,52.0 L119.0,52.6 L120.9,53.3 L122.8,54.2 L124.7,55.0 L126.6,55.7 L128.5,56.4 L130.4,57.3 L132.3,58.1 L134.2,58.9 L136.1,59.7 L138.0,60.3 L139.9,60.9 L141.8,61.6 L143.7,62.4 L145.6,63.0 L147.5,63.6 L149.4,64.2 L151.3,64.8 L153.2,65.3 L155.1,65.1 L157.0,64.5 L158.9,64.1 L160.8,63.9 L162.7,64.4 L164.6,65.3 L166.5,66.3 L168.4,67.0 L170.3,67.5 L172.2,67.8 L174.1,68.0 L176.0,68.0 L200,68.0 L200,0 Z';
const REFLECTION_TRANSFORM = 'translate(0,170.4) scale(1,-0.42)';
const LETTERS = 'LLL';

interface LettersProps {
  readonly fill: string;
  readonly stroke?: string;
}

function Letters({ fill, stroke }: LettersProps) {
  return (
    <text
      x="100"
      y="118"
      textAnchor="middle"
      fontFamily="'Big Shoulders', sans-serif"
      fontWeight="900"
      fontSize="108"
      letterSpacing="-3"
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke === undefined ? undefined : OUTLINE_STROKE_WIDTH}
    >
      {LETTERS}
    </text>
  );
}

interface BrandLogoProps {
  readonly width: number;
  readonly label: string;
}

// @AssetSource https://claude.ai/artifact/NAHvkdxnmCgGxzgG7YJi6r own-work-approved-canvas
// @FollowsBlueprint atom-plain
export function BrandLogo({ width, label }: BrandLogoProps) {
  const id = useId();
  const gradientId = `${id}-gradient`;
  const fadeId = `${id}-fade`;
  const belowId = `${id}-below`;
  const aboveId = `${id}-above`;
  const maskId = `${id}-mask`;
  const rippleId = `${id}-ripple`;
  return (
    <svg
      viewBox={VIEW_BOX}
      width={width}
      height={Math.round(width * HEIGHT_PER_WIDTH)}
      role="img"
      aria-label={label}
      className="shrink-0 text-ink"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="40"
          x2="0"
          y2="120"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="var(--color-bark)" />
          <stop offset="1" stopColor="var(--color-moss)" />
        </linearGradient>
        <linearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={belowId}>
          <path d={BELOW_RIDGE_PATH} />
        </clipPath>
        <clipPath id={aboveId}>
          <path d={ABOVE_RIDGE_PATH} />
        </clipPath>
        <mask id={maskId}>
          <rect x="0" y="120" width="200" height="38" fill={`url(#${fadeId})`} />
        </mask>
        <filter id={rippleId} x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.42"
            numOctaves="1"
            seed="4"
            result="noise"
          />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" />
        </filter>
      </defs>
      <g clipPath={`url(#${belowId})`}>
        <Letters fill={`url(#${gradientId})`} />
      </g>
      <g clipPath={`url(#${aboveId})`}>
        <Letters fill="none" stroke="currentColor" />
      </g>
      <path
        d={RIDGE_PATH}
        fill="none"
        stroke="var(--color-rust)"
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <g mask={`url(#${maskId})`}>
        <g transform={REFLECTION_TRANSFORM} filter={`url(#${rippleId})`} opacity="0.7">
          <g clipPath={`url(#${belowId})`}>
            <Letters fill={`url(#${gradientId})`} />
          </g>
        </g>
      </g>
      <line x1="22" y1="120.5" x2="178" y2="120.5" stroke="var(--color-moss)" strokeWidth="0.8" />
    </svg>
  );
}
