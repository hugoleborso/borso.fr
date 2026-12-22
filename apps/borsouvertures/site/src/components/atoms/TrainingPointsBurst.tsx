import { flyPointsToTotal } from '@/lib/motion.setup';

interface TrainingPointsBurstProps {
  label: string;
}

// @FollowsBlueprint atom-plain
export function TrainingPointsBurst({ label }: TrainingPointsBurstProps) {
  return (
    <span
      ref={flyPointsToTotal}
      aria-hidden="true"
      className="absolute bottom-4 right-4 z-20 flex items-center justify-center size-20 rounded-badge text-3xl font-heading font-heavy tabular-nums bg-flying-points text-on-flying-points pointer-events-none motion-safe:invisible motion-reduce:animate-points-calm"
    >
      {label}
    </span>
  );
}
