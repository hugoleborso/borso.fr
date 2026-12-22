import type { ProgressMark } from '@/training/training-view.core';

interface TrainingProgressProps {
  marks: readonly ProgressMark[];
}

const SEGMENT_CLASS = 'h-(--progress-height) flex-1 rounded-progress shadow-bead';

const CLASS_BY_MARK: Record<ProgressMark, string> = {
  recalled: SEGMENT_CLASS + ' bg-verdict-right animate-segment-in',
  missed: SEGMENT_CLASS + ' bg-verdict-wrong animate-segment-in',
  current: SEGMENT_CLASS + ' bg-progress-current',
  ahead: SEGMENT_CLASS + ' bg-progress-track',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingProgress({ marks }: TrainingProgressProps) {
  return (
    <div aria-hidden="true" className="flex flex-1 gap-(--bead-gap)">
      {marks.map((mark, index) => (
        <span key={`segment-${String(index)}`} className={CLASS_BY_MARK[mark]} />
      ))}
    </div>
  );
}
