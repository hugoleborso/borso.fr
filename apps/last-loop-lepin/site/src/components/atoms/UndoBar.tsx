import clsx from 'clsx';

export type UndoBarShape = 'row' | 'cell';

const BAR_CLASS = 'flex items-center border-2 border-ink bg-ink font-mono font-semibold text-paper';

const BAR_CLASS_BY_SHAPE: Readonly<Record<UndoBarShape, string>> = {
  row: 'mt-auto shrink-0 gap-3 py-0.5 pl-4 pr-0.5 text-[13px]',
  cell: 'min-w-0 flex-[3] gap-1.5 pl-2 text-[11px] leading-[1.2]',
};

interface UndoBarProps {
  readonly shape: UndoBarShape;
  readonly label: string;
  readonly actionLabel: string;
  readonly onUndo: () => void;
}

// @FollowsBlueprint atom-lookup-variants
export function UndoBar({ shape, label, actionLabel, onUndo }: UndoBarProps) {
  return (
    <div className={clsx(BAR_CLASS, BAR_CLASS_BY_SHAPE[shape])}>
      <span aria-hidden>✓</span>
      <span className="line-clamp-3 min-w-0 flex-1 break-words">{label}</span>
      <button
        type="button"
        className="min-h-11 shrink-0 border-2 border-paper px-3 text-[12px] uppercase tracking-[0.08em]"
        onClick={onUndo}
      >
        {actionLabel}
      </button>
    </div>
  );
}
