import type { HTMLAttributes, JSX } from 'react';
import { composeClassName } from './class-name.utils';

const CENTERED_SCREEN_CLASS =
  'min-h-dvh flex items-center justify-center px-4 py-10 short:py-6 bg-bg';

// @FollowsBlueprint atom-plain
export function CenteredScreen({ className, ...rest }: HTMLAttributes<HTMLElement>): JSX.Element {
  return <main className={composeClassName(CENTERED_SCREEN_CLASS, className)} {...rest} />;
}
