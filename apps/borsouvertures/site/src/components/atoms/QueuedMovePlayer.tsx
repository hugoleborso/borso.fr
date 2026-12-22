import { useState } from 'react';
import { buildCallAfterSlide } from '@/lib/board-motion.setup';

// @FollowsBlueprint atom-plain
export function QueuedMovePlayer({ onDue }: { onDue: () => void }) {
  const [playAfterSlide] = useState(() => buildCallAfterSlide(onDue));
  return <span ref={playAfterSlide} hidden data-queued-move />;
}
