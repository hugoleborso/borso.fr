import { Icon, type IconName } from '@/components/atoms/Icon';

interface TrainingLinkTileProps {
  icon: IconName;
  label: string;
  onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingLinkTile({ icon, label, onOpen }: TrainingLinkTileProps) {
  return (
    <button
      type="button"
      className="flex items-center gap-2.5 min-w-0 min-h-14 px-3 py-2 rounded-tile bg-card text-on-card shadow-card text-left font-bold leading-tight touch-manipulation transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]"
      onClick={onOpen}
    >
      <Icon name={icon} />
      <span className="flex-1 min-w-0">{label}</span>
    </button>
  );
}
