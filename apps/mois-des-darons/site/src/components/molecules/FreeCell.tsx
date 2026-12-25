import { Icon } from '../atoms/Icon';

interface FreeCellProps {
  readonly label: string;
  readonly onAdd: () => void;
}

// @FollowsBlueprint molecule-presentational
export function FreeCell({ label, onAdd }: FreeCellProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onAdd}
      className="flex flex-1 items-center justify-center border-2 border-dashed border-butter-line text-brick transition-colors hover:border-brick hover:bg-butter-deep focus-visible:-outline-offset-3"
    >
      <Icon name="add" className="size-8" strokeWidth={3} />
    </button>
  );
}
