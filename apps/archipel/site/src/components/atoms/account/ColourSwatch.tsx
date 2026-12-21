import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

const swatch = cva(
  'border-oak-deep flex shrink-0 items-center justify-center rounded-full border-2',
  {
    variants: {
      colour: {
        red: 'bg-red-700',
        blue: 'bg-blue-700',
        orange: 'bg-orange-500',
        white: 'bg-white',
        green: 'bg-green-700',
        purple: 'bg-purple-700',
        none: 'bg-sea',
      },
      size: {
        large: 'size-14',
        small: 'size-8',
      },
    },
  },
);

export type SwatchColour = 'red' | 'blue' | 'orange' | 'white' | 'green' | 'purple' | 'none';

interface ColourSwatchProps {
  readonly colour: SwatchColour;
  readonly size: 'large' | 'small';
  readonly children?: ReactNode;
}

// @FollowsBlueprint atom-variant
export function ColourSwatch({ colour, size, children }: ColourSwatchProps) {
  return <span className={swatch({ colour, size })}>{children}</span>;
}
