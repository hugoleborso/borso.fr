import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

const swatch = cva('on-panel flex shrink-0 items-center justify-center rounded-full', {
  variants: {
    colour: {
      red: 'bg-player-red',
      blue: 'bg-player-blue',
      orange: 'bg-player-orange',
      white: 'bg-player-white',
      green: 'bg-player-pink',
      purple: 'bg-player-black-body',
      none: 'bg-panel',
    },
    size: {
      large: 'size-14 short:size-10',
      profile: 'size-full',
      small: 'size-8',
    },
  },
});

export type SwatchColour = 'red' | 'blue' | 'orange' | 'white' | 'green' | 'purple' | 'none';

interface ColourSwatchProps {
  readonly colour: SwatchColour;
  readonly size: 'large' | 'profile' | 'small';
  readonly children?: ReactNode;
}

// @FollowsBlueprint atom-variant
export function ColourSwatch({ colour, size, children }: ColourSwatchProps) {
  return <span className={swatch({ colour, size })}>{children}</span>;
}
