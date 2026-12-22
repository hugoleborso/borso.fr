import type { Side } from '@/state/persistedState.utils';
import { SpokenText } from './SpokenText';

interface TrainingTurnLineProps {
  side: Side;
  label: string;
  spoken: string | null;
}

const DISC_CLASS = 'shrink-0 size-5 rounded-badge border-2 border-outline';

const DISC_CLASS_BY_SIDE: Record<Side, string> = {
  white: DISC_CLASS + ' bg-evaluation-white',
  black: DISC_CLASS + ' bg-evaluation-black',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingTurnLine({ side, label, spoken }: TrainingTurnLineProps) {
  return (
    <p className="flex items-center gap-2 text-lg font-bold leading-tight">
      <span aria-hidden="true" className={DISC_CLASS_BY_SIDE[side]} />
      <SpokenText text={label} spoken={spoken} />
    </p>
  );
}
