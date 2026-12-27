import logoIsland from '@site/assets/logo-island.webp';
import type { Ref } from 'react';

interface LogoIslandProps {
  readonly ref: Ref<HTMLImageElement>;
}

// @FollowsBlueprint atom-plain
export function LogoIsland({ ref }: LogoIslandProps) {
  return (
    <img
      ref={ref}
      src={logoIsland}
      alt=""
      draggable={false}
      className="pointer-events-none max-h-67 min-h-16 w-full max-w-80 flex-1 object-contain wide-room:max-w-26 wide-room:self-stretch"
    />
  );
}
