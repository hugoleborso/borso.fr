import { selectYearButtonColors } from '../../labours/labours-appearance.core';

export const LABOURS_PANEL_ID = 'labours-panel';

export interface LaboursTab<TabId extends string> {
  id: TabId;
  label: string;
}

interface LaboursTabsProps<TabId extends string> {
  tabs: readonly LaboursTab<TabId>[];
  selectedId: TabId;
  label: string;
  onSelect: (tabId: TabId) => void;
}

const TAB_CLASS_NAME =
  'min-h-11 flex-1 cursor-pointer appearance-none border border-labours-ink px-2.5 font-labours-sans text-[12px] font-medium tracking-[0.04em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-labours-accent labours-stack:px-5 labours-stack:text-[13px]';

// @FollowsBlueprint atom-plain
export function LaboursTabs<TabId extends string>({
  tabs,
  selectedId,
  label,
  onSelect,
}: LaboursTabsProps<TabId>) {
  return (
    <div role="tablist" aria-label={label} className="flex">
      {tabs.map((tab) => {
        const isSelected = tab.id === selectedId;
        const colors = selectYearButtonColors(isSelected);
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={LABOURS_PANEL_ID}
            className={TAB_CLASS_NAME}
            style={{ background: colors.background, color: colors.color }}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
