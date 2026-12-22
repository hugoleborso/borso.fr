import type { ProgressMark } from '@/training/training-view.core';

interface TrainingProgressProps {
  marks: readonly ProgressMark[];
}

const BEAD_CLASS =
  'relative h-(--bead-height) min-w-0 flex-1 max-w-(--bead-width) rounded-bead border-(length:--border-bead) border-outline origin-left';

const CLASS_BY_MARK: Record<ProgressMark, string> = {
  recalled: BEAD_CLASS + ' bg-progress-right shadow-bead animate-segment-in',
  missed: BEAD_CLASS + ' bg-progress-wrong shadow-bead animate-segment-in',
  current: BEAD_CLASS + ' bg-progress-current scale-(--bead-current-scale)',
  ahead: BEAD_CLASS + ' bg-progress-track',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingProgress({ marks }: TrainingProgressProps) {
  return (
    <div
      aria-hidden="true"
      data-motion-target="session-progress"
      className="relative flex flex-1 justify-between gap-(--bead-gap) [clip-path:var(--clip-bar)] before:absolute before:inset-x-1 before:top-1/2 before:h-(--meter-rail) before:-translate-y-1/2 before:bg-progress-track"
    >
      {marks.map((mark, index) => (
        <span key={`segment-${String(index)}`} className={CLASS_BY_MARK[mark]} />
      ))}
    </div>
  );
}
