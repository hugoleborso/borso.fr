import { Icon, type IconName } from '@/components/atoms/Icon';
import type { ValueByFlag } from '@/lib/componentTable.types';

interface TabButtonProps {
  icon: IconName;
  label: string;
  name: string;
  isCurrent: boolean;
  onActivate: () => void;
}

const TAB_BASE =
  'relative flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 ' +
  'text-[0.8125rem] font-semibold leading-4 whitespace-nowrap ' +
  'transition-[color,transform] duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]';

// @FollowsBlueprint component-lookup-table
const TAB_CLASS_BY_CURRENT: ValueByFlag<string> = {
  true: TAB_BASE + ' text-on-tab-bar',
  false: TAB_BASE + ' text-on-tab-bar-muted hover:text-on-tab-bar',
};

const MARKER_CLASS_BY_CURRENT: ValueByFlag<string> = {
  true: 'inline-flex px-3.5 py-0.5 rounded-tab-marker border-(length:--border-meter) border-outline bg-tab-marker text-on-tab-marker shadow-tab-marker animate-combo-pop',
  false: 'inline-flex px-3.5 py-0.5 border-(length:--border-meter) border-transparent',
};

// @FollowsBlueprint atom-plain
export function TabButton({ icon, label, name, isCurrent, onActivate }: TabButtonProps) {
  return (
    <button
      type="button"
      className={TAB_CLASS_BY_CURRENT[`${isCurrent}`]}
      aria-label={name}
      aria-current={isCurrent ? 'page' : undefined}
      onClick={onActivate}
    >
      <span className={MARKER_CLASS_BY_CURRENT[`${isCurrent}`]}>
        <Icon name={icon} />
      </span>
      <span className="max-w-full overflow-hidden text-ellipsis">{label}</span>
    </button>
  );
}
