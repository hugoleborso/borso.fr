import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

const swatch = cva(
  'border-oak-deep flex shrink-0 items-center justify-center rounded-full border-2',
  {
    variants: {
      colour: {
        red: 'bg-player-red',
        blue: 'bg-player-blue',
        orange: 'bg-player-orange',
        white: 'bg-player-white',
        green: 'bg-player-pink',
        purple: 'bg-player-black-body',
        none: 'bg-shoal',
      },
      size: {
        large: 'size-14',
        profile: 'size-[45px]',
        small: 'size-8',
      },
    },
  },
);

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
