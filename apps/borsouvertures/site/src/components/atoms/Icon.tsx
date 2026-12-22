import { PAWN_GLYPH, PHOSPHOR_GLYPHS } from './icon-glyphs';

export type IconName = keyof typeof PHOSPHOR_GLYPHS | 'coach';

export type IconSize = 'small' | 'regular' | 'large' | 'tile' | 'huge';

interface IconProps {
  name: IconName;
  size?: IconSize;
}

const PIXELS_BY_SIZE: Record<IconSize, number> = {
  small: 18,
  regular: 25,
  large: 32,
  tile: 46,
  huge: 64,
};

const PHOSPHOR_VIEW_BOX = '0 0 256 256';
const PAWN_VIEW_BOX = '-96 0 512 512';

const PATH_BY_NAME: Record<IconName, string> = { ...PHOSPHOR_GLYPHS, coach: PAWN_GLYPH };

const VIEW_BOX_BY_NAME: Partial<Record<IconName, string>> = { coach: PAWN_VIEW_BOX };

// @FollowsBlueprint atom-icon-registry
export function Icon({ name, size = 'regular' }: IconProps) {
  return (
    <svg
      width={PIXELS_BY_SIZE[size]}
      height={PIXELS_BY_SIZE[size]}
      viewBox={VIEW_BOX_BY_NAME[name] ?? PHOSPHOR_VIEW_BOX}
      fill="currentColor"
      className="inline-block shrink-0"
      aria-hidden="true"
    >
      <path d={PATH_BY_NAME[name]} />
    </svg>
  );
}
