export const SUN_SHEEN_ID = 'board-sun-sheen';
export const SUN_GLOW_ID = 'board-sun-glow';
export const SUN_FACE_ID = 'board-sun-face';
export const LAMP_FACE_ID = 'board-lamp-face';
export const CHIP_SHADE_ID = 'board-chip-shade';

// @FollowsBlueprint atom-plain
export function BoardDefs() {
  return (
    <defs>
      <linearGradient id={SUN_SHEEN_ID} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--color-sun-shine)' }} />
        <stop offset="0.35" style={{ stopColor: 'var(--color-sun)' }} />
        <stop offset="0.7" style={{ stopColor: 'var(--color-sun-deep)' }} />
        <stop offset="1" style={{ stopColor: 'var(--color-sun-soft)' }} />
      </linearGradient>
      <radialGradient id={SUN_GLOW_ID}>
        <stop offset="0.72" stopOpacity="0" style={{ stopColor: 'var(--color-sun-glow)' }} />
        <stop offset="1" stopOpacity="0.45" style={{ stopColor: 'var(--color-sun-glow)' }} />
      </radialGradient>
      <radialGradient id={SUN_FACE_ID}>
        <stop offset="0" stopOpacity="0.45" style={{ stopColor: 'var(--color-sun-glow)' }} />
        <stop offset="1" stopOpacity="0.7" style={{ stopColor: 'var(--color-sun-glow)' }} />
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
