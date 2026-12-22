import type { ValueByFlag } from '@/lib/componentTable.types';
import type { Side } from '@/state/persistedState.utils';
import { SpokenText } from './SpokenText';

interface TrainingTurnLineProps {
  side: Side;
  label: string;
  spoken: string | null;
  isDiscEnoughWhenShort: boolean;
}

const DISC_CLASS = 'shrink-0 size-5 rounded-badge border-2 border-current';

const DISC_CLASS_BY_SIDE: Record<Side, string> = {
  white: DISC_CLASS + ' bg-evaluation-white',
  black: DISC_CLASS + ' bg-evaluation-black',
};

const LABEL_CLASS_BY_DISC_ENOUGH: ValueByFlag<string> = {
  true: 'short:sr-only',
  false: '',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingTurnLine({
  side,
  label,
  spoken,
  isDiscEnoughWhenShort,
}: TrainingTurnLineProps) {
  return (
    <p className="flex items-center gap-2 text-lg font-bold leading-tight">
      <span aria-hidden="true" className={DISC_CLASS_BY_SIDE[side]} />
      <span className={LABEL_CLASS_BY_DISC_ENOUGH[`${isDiscEnoughWhenShort}`]}>
        <SpokenText text={label} spoken={spoken} />
      </span>
    </p>
  );
}
