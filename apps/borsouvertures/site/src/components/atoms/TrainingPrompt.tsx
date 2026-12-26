import type { ValueByFlag } from '@/lib/componentTable.types';
import { DISPLAY_CLASS } from './display-styles';
import { SpokenText } from './SpokenText';

interface TrainingPromptProps {
  text: string;
  spoken: string | null;
  isShort: boolean;
}

const CLASS_BY_SHORT: ValueByFlag<string> = {
  true: DISPLAY_CLASS + ' text-5xl leading-none',
  false: 'text-lg max-[22rem]:text-base font-bold leading-tight text-balance',
};

// @FollowsBlueprint atom-plain
export function TrainingPrompt({ text, spoken, isShort }: TrainingPromptProps) {
  return (
    <p className={CLASS_BY_SHORT[`${isShort}`]}>
      <SpokenText text={text} spoken={spoken} />
    </p>
  );
}
