import { BottomSheet } from './BottomSheet';

interface HomeScreenHintProps {
  readonly title: string;
  readonly steps: readonly string[];
  readonly closeLabel: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function HomeScreenHint({ title, steps, closeLabel, onClose }: HomeScreenHintProps) {
  return (
    <BottomSheet title={title} closeLabel={closeLabel} onClose={onClose}>
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[14px] leading-snug">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </BottomSheet>
  );
}
