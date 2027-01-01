import clsx from 'clsx';
import type { NameSize } from '../../lib/name-size.utils';

export type UndoBarShape = 'row' | 'cell';

const BAR_CLASS = 'flex items-center border-2 border-ink bg-ink font-mono font-semibold text-paper';

const BAR_CLASS_BY_SHAPE: Readonly<Record<UndoBarShape, string>> = {
  row: 'mt-auto shrink-0 gap-3 pl-4 pr-0.5 text-[13px]',
  cell: 'min-w-0 flex-[5] gap-1 pl-1.5 text-[11px] short:py-0',
};

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'font-body leading-tight',
  long: 'font-display text-[11px] leading-tight short:leading-none',
};

const PADDING_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'py-0.5',
  long: 'py-0',
};

const BUTTON_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'px-2 tracking-[0.08em]',
  long: 'px-0.5',
};

interface UndoBarProps {
  readonly shape: UndoBarShape;
  readonly name: string;
  readonly nameSize: NameSize;
  readonly loop: string;
  readonly actionLabel: string;
  readonly onUndo: () => void;
}

// @FollowsBlueprint atom-lookup-variants
export function UndoBar({ shape, name, nameSize, loop, actionLabel, onUndo }: UndoBarProps) {
  return (
    <div className={clsx(BAR_CLASS, BAR_CLASS_BY_SHAPE[shape], PADDING_CLASS_BY_SIZE[nameSize])}>
      <span className={clsx('min-w-0 flex-1 break-words', NAME_CLASS_BY_SIZE[nameSize])}>
        <span className="mr-1.5 inline-block font-mono tabular-nums">
          <span aria-hidden>✓</span> <span>{loop}</span>
        </span>
        <span>{name}</span>
      </span>
      <button
        type="button"
        className={clsx(
          'min-h-11 shrink-0 border-2 border-paper text-[12px] uppercase',
          BUTTON_CLASS_BY_SIZE[nameSize],
        )}
        onClick={onUndo}
      >
        {actionLabel}
      </button>
    </div>
  );
}
