import type { HTMLAttributes, JSX } from 'react';
import { trackMessageSpot } from '../../lib/message-spot.adapter';
import { composeClassName } from './class-name.utils';

const MESSAGE_SPOT_CLASS_NAME =
  'sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 h-0 shrink-0 -mb-3 short:-mb-2';

// @FollowsBlueprint atom-plain
export function BottomButtons({ className, ...rest }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return (
    <>
      <div ref={trackMessageSpot} className={MESSAGE_SPOT_CLASS_NAME} />
      <div className={composeClassName('gap-2 shrink-0', className)} {...rest} />
    </>
  );
}
