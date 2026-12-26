import type { ChoiceTone } from '@/training/training-view.core';

interface TrainingChoiceButtonProps {
  label: string;
  tone: ChoiceTone;
  onChoose: () => void;
}

const CHOICE_CLASS =
  'flex items-center justify-center w-full h-full min-h-11 px-3 py-1 rounded-choice ' +
  'text-[0.9375rem] max-[22rem]:text-[0.8125rem] max-[22rem]:px-2 font-bold leading-[1.15] text-center text-balance ' +
  'transition-[background-color,color,opacity,transform] duration-(--motion-press) ease-out-quick';

const CLASS_BY_TONE: Record<ChoiceTone, string> = {
  open:
    CHOICE_CLASS +
    ' animate-choice-in border-outline bg-choice text-on-choice shadow-choice active:[transform:var(--transform-tap)]',
  right:
    CHOICE_CLASS +
    ' border-outline shadow-choice bg-verdict-right text-on-verdict-right animate-choice-right',
  wrong:
    CHOICE_CLASS +
    ' border-outline shadow-choice bg-verdict-wrong text-on-verdict-wrong animate-shake',
  faded: CHOICE_CLASS + ' border-outline bg-choice text-on-choice-muted opacity-60',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingChoiceButton({ label, tone, onChoose }: TrainingChoiceButtonProps) {
  return (
    <button
      type="button"
      className={CLASS_BY_TONE[tone]}
      disabled={tone !== 'open'}
      onClick={onChoose}
    >
      {label}
    </button>
  );
}
