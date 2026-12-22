import type { ChoiceTone } from '@/training/training-view.core';

interface TrainingChoiceButtonProps {
  label: string;
  tone: ChoiceTone;
  onChoose: () => void;
}

const CHOICE_CLASS =
  'flex items-center justify-center w-full h-full min-h-11 px-3 py-1 rounded-control ' +
  'border-(length:--border-choice) ' +
  'text-[0.9375rem] font-bold leading-tight text-center text-balance ' +
  'transition-[background-color,color,opacity,transform] duration-(--motion-press) ease-out-quick';

const CLASS_BY_TONE: Record<ChoiceTone, string> = {
  open:
    CHOICE_CLASS +
    ' animate-choice-in border-choice-edge bg-choice text-on-choice shadow-choice hover:bg-surface active:scale-(--press-scale) active:translate-y-(--press-shift)',
  right:
    CHOICE_CLASS +
    ' border-verdict-right bg-verdict-right text-on-verdict-right animate-choice-right',
  wrong:
    CHOICE_CLASS +
    ' border-verdict-wrong bg-verdict-wrong text-on-verdict-wrong animate-choice-wrong',
  faded: CHOICE_CLASS + ' border-rule bg-choice text-ink-muted',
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
