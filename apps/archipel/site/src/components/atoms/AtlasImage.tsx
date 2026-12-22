import type { AtlasCut, SheetSize } from '@site/lib/board/figure-atlas.core';

interface AtlasImageProps {
  readonly source: string;
  readonly sheet: SheetSize;
  readonly cut: AtlasCut;
}

// @FollowsBlueprint atom-plain
export function AtlasImage({ source, sheet, cut }: AtlasImageProps) {
  return (
    <svg
      x={cut.x}
      y={cut.y}
      width={cut.width}
      height={cut.height}
      viewBox={cut.viewBox}
      preserveAspectRatio="none"
    >
      <image href={source} width={sheet.width} height={sheet.height} />
    </svg>
  );
}
