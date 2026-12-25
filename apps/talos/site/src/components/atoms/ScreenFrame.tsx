import type { HTMLAttributes, JSX } from 'react';
import { composeClassName } from './class-name.utils';

const FRAME_CLASS_NAME = 'flex flex-col short:pb-0 h-(--screen-frame-height)';

// @FollowsBlueprint atom-plain
export function ScreenFrame({ className, ...rest }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return <div className={composeClassName(FRAME_CLASS_NAME, className)} {...rest} />;
}
