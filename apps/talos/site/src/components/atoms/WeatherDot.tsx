import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';

export interface WeatherDotProps {
  readonly fillClassName: string;
  readonly className?: string;
}

// @FollowsBlueprint atom-plain
export function WeatherDot({ fillClassName, className }: WeatherDotProps): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={composeClassName(
        'inline-block size-2.5 shrink-0 rounded-full',
        fillClassName,
        className,
      )}
    />
  );
}
