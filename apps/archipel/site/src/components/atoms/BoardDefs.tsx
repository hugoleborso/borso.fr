import { readTileGradientId } from '@site/lib/board/board-drawing.utils';

const PAINTED_LOOKS = ['wood', 'brick', 'wheat', 'wool', 'ore', 'desert', 'gold'] as const;
const GRADIENT_CENTRE_Y = 0.45;
const GRADIENT_REACH = 0.6;
const GRADIENT_FLAT_UNTIL = 0.55;

export const BRASS_SHEEN_ID = 'board-brass-sheen';
export const BRASS_GLOW_ID = 'board-brass-glow';
export const BRASS_FACE_ID = 'board-brass-face';
export const LAMP_FACE_ID = 'board-lamp-face';
export const CHIP_SHADE_ID = 'board-chip-shade';

// @FollowsBlueprint atom-plain
export function BoardDefs() {
  return (
    <defs>
      {PAINTED_LOOKS.map((look) => (
        <radialGradient
          key={look}
          id={readTileGradientId(look)}
          cx="0.5"
          cy={GRADIENT_CENTRE_Y}
          r={GRADIENT_REACH}
        >
          <stop offset={GRADIENT_FLAT_UNTIL} style={{ stopColor: `var(--color-tile-${look})` }} />
          <stop offset="1" style={{ stopColor: `var(--color-tile-${look}-side)` }} />
        </radialGradient>
      ))}
      <linearGradient id={BRASS_SHEEN_ID} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--color-brass-shine)' }} />
        <stop offset="0.35" style={{ stopColor: 'var(--color-gold)' }} />
        <stop offset="0.7" style={{ stopColor: 'var(--color-gold-deep)' }} />
        <stop offset="1" style={{ stopColor: 'var(--color-brass-pale)' }} />
      </linearGradient>
      <radialGradient id={BRASS_GLOW_ID}>
        <stop offset="0.72" stopOpacity="0" style={{ stopColor: 'var(--color-brass-glow)' }} />
        <stop offset="1" stopOpacity="0.45" style={{ stopColor: 'var(--color-brass-glow)' }} />
      </radialGradient>
      <radialGradient id={BRASS_FACE_ID}>
        <stop offset="0" stopOpacity="0.45" style={{ stopColor: 'var(--color-brass-glow)' }} />
        <stop offset="1" stopOpacity="0.7" style={{ stopColor: 'var(--color-brass-glow)' }} />
      </radialGradient>
      <linearGradient id={CHIP_SHADE_ID}>
        <stop offset="0" stopOpacity="0.05" style={{ stopColor: 'var(--color-piece-shadow)' }} />
        <stop offset="1" stopOpacity="0.5" style={{ stopColor: 'var(--color-piece-shadow)' }} />
      </linearGradient>
      <radialGradient id={LAMP_FACE_ID} cx="0.5" cy="0.35" r="0.75">
        <stop offset="0" stopOpacity="0.18" style={{ stopColor: 'var(--color-lamp-face)' }} />
        <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--color-lamp-face)' }} />
      </radialGradient>
    </defs>
  );
}
