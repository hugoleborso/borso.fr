import clsx from 'clsx';

const TAB_LOOKS = {
  selected: 'border-accent text-accent',
  idle: 'border-outline text-muted',
} as const;

export interface SectionTab<TabId extends string> {
  readonly id: TabId;
  readonly label: string;
  readonly alert?: string | null;
}

export interface SectionTabsProps<TabId extends string> {
  readonly label: string;
  readonly tabs: readonly SectionTab<TabId>[];
  readonly selectedId: TabId;
  readonly onSelect: (tabId: TabId) => void;
}

// @FollowsBlueprint atom-variant-table
export function SectionTabs<TabId extends string>({
  label,
  tabs,
  selectedId,
  onSelect,
}: SectionTabsProps<TabId>) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0">
      {tabs.map((tab) => {
        const isSelected = tab.id === selectedId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => {
              onSelect(tab.id);
            }}
            className={clsx(
              'flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 text-base font-bold',
              TAB_LOOKS[isSelected ? 'selected' : 'idle'],
            )}
          >
            {tab.label}
            {tab.alert === undefined || tab.alert === null ? null : (
              <span role="img" aria-label={tab.alert} className="size-1.5 rounded-full bg-accent" />
            )}
          </button>
        );
      })}
    </div>
  );
}
