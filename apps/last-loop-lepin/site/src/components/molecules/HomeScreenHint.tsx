import { Icon } from '../atoms/Icon';

interface HomeScreenHintProps {
  readonly title: string;
  readonly steps: readonly string[];
  readonly closeLabel: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function HomeScreenHint({ title, steps, closeLabel, onClose }: HomeScreenHintProps) {
  return (
    <div role="note" className="flex flex-col gap-2 border-2 border-paper bg-paper p-3 text-ink">
      <div className="flex items-start justify-between gap-2">
        <p className="m-0 font-display text-[18px] font-black uppercase leading-tight">{title}</p>
        <button
          type="button"
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-ink"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[14px] leading-snug">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
