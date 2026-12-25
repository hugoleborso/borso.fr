import { Icon } from '../atoms/Icon';

interface MoveBarProps {
  readonly earlierLabel: string;
  readonly laterLabel: string;
  readonly onMoveEarlier: (() => void) | null;
  readonly onMoveLater: (() => void) | null;
  readonly onEdit: () => void;
}

const ARROW_CLASS =
  'flex w-11 shrink-0 items-center justify-center hover:text-brick focus-visible:-outline-offset-3 disabled:invisible';

// @FollowsBlueprint molecule-presentational
export function MoveBar({
  earlierLabel,
  laterLabel,
  onMoveEarlier,
  onMoveLater,
  onEdit,
}: MoveBarProps) {
  return (
    <div className="relative h-8 shrink-0 bg-sunk text-ink lg:h-11">
      <div className="absolute inset-x-0 -inset-y-1.5 flex items-stretch lg:inset-y-0">
        <button
          type="button"
          aria-label={earlierLabel}
          disabled={onMoveEarlier === null}
          onClick={onMoveEarlier ?? undefined}
          className={ARROW_CLASS}
        >
          <Icon name="back" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={onEdit}
          className="flex flex-1 items-center justify-center text-ink-mute hover:text-brick"
        >
          <Icon name="edit" className="size-4" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          aria-label={laterLabel}
          disabled={onMoveLater === null}
          onClick={onMoveLater ?? undefined}
          className={ARROW_CLASS}
        >
          <Icon name="open" />
        </button>
      </div>
    </div>
  );
}
