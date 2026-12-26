import type { ReactNode } from 'react';
import type { ValueByFlag } from '@/lib/componentTable.types';

interface PictureOptionProps {
  label: string;
  groupName: string;
  isChosen: boolean;
  onChoose: () => void;
  children: ReactNode;
}

const OPTION_CLASS =
  'relative flex flex-col items-center gap-1.5 shorter:gap-1 min-w-0 min-h-11 px-0.5 pt-1.5 shorter:pt-1 pb-2 shorter:pb-1 rounded-card text-center text-xs font-bold leading-tight ' +
  'border-3 cursor-pointer touch-manipulation transition-transform duration-(--motion-press) ease-press ' +
  'active:[transform:var(--transform-tap)] has-focus-visible:outline-3 has-focus-visible:outline-accent';

const CLASS_BY_CHOSEN: ValueByFlag<string> = {
  true: OPTION_CLASS + ' border-accent bg-surface',
  false: OPTION_CLASS + ' border-transparent',
};

// @FollowsBlueprint atom-lookup-variants
export function PictureOption({
  label,
  groupName,
  isChosen,
  onChoose,
  children,
}: PictureOptionProps) {
  return (
    <label className={CLASS_BY_CHOSEN[`${isChosen}`]}>
      <input
        type="radio"
        name={groupName}
        checked={isChosen}
        onChange={onChoose}
        className="sr-only"
      />
      {children}
      <span>{label}</span>
    </label>
  );
}
