import { Icon } from '../atoms/Icon';

const LOOK_BY_SOURCE = {
  camera: { icon: 'camera', capture: 'user' },
  files: { icon: 'photo', capture: undefined },
} as const;

interface PhotoSourceButtonProps {
  readonly source: keyof typeof LOOK_BY_SOURCE;
  readonly label: string;
  readonly isDisabled: boolean;
  readonly onPick: (file: File) => void;
}

// @FollowsBlueprint molecule-field
export function PhotoSourceButton({ source, label, isDisabled, onPick }: PhotoSourceButtonProps) {
  const look = LOOK_BY_SOURCE[source];
  return (
    <label
      title={label}
      className="grid size-11 cursor-pointer place-items-center bg-paper text-ink transition-colors hover:bg-sunk has-[:disabled]:cursor-wait has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink"
    >
      <input
        type="file"
        accept="image/*"
        capture={look.capture}
        aria-label={label}
        disabled={isDisabled}
        className="sr-only"
        onChange={(event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (file !== undefined) onPick(file);
          input.value = '';
        }}
      />
      <Icon name={look.icon} className="size-5.5" />
    </label>
  );
}
