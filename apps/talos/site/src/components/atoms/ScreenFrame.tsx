import type { HTMLAttributes, JSX } from 'react';
import { composeClassName } from './class-name.utils';

const FRAME_CLASS_NAME =
  'flex flex-col h-(--screen-frame-height) [--screen-frame-height:calc(100svh-5rem-var(--offline-banner-height,0px)-env(safe-area-inset-top)-env(safe-area-inset-bottom))]';

// @FollowsBlueprint atom-plain
export function ScreenFrame({ className, ...rest }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return <div className={composeClassName(FRAME_CLASS_NAME, className)} {...rest} />;
}
