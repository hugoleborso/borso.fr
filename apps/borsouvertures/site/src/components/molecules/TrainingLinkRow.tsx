import { Icon, type IconName } from '@/components/atoms/Icon';

interface TrainingLinkRowProps {
  icon: IconName;
  label: string;
  onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingLinkRow({ icon, label, onOpen }: TrainingLinkRowProps) {
  return (
    <button
      type="button"
      className="flex items-center gap-3 w-full min-h-14 border-b-2 border-rule text-left font-bold last:border-b-0 transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]"
      onClick={onOpen}
    >
      <Icon name={icon} />
      <span className="flex-1">{label}</span>
      <Icon name="chevron-right" />
    </button>
  );
}
