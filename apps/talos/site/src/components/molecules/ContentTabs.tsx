import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedFilter } from './SegmentedFilter';

export interface ContentTab {
  readonly value: string;
  readonly label: string;
  readonly content: ReactNode;
}

export interface ContentTabsProps {
  readonly tabs: readonly ContentTab[];
  readonly cover?: ReactNode;
  readonly onCoverClosed?: () => void;
}

// @FollowsBlueprint molecule-local-state
export function ContentTabs({
  tabs,
  cover = null,
  onCoverClosed,
}: ContentTabsProps): JSX.Element | null {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const shown = tabs.find((tab) => tab.value === selected) ?? tabs[0];
  if (shown === undefined) return null;
  const isAlone = tabs.length === 1;
  return (
    <div className="flex flex-col gap-3 min-h-0 flex-auto short:gap-2 with-offer:short:gap-1">
      {isAlone ? null : (
        <SegmentedFilter
          label={t('common.tabs')}
          options={tabs}
          selected={cover === null ? shown.value : null}
          onSelected={(value) => {
            setSelected(value);
            onCoverClosed?.();
          }}
        />
      )}
      {cover ?? (
        <section
          key={shown.value}
          aria-label={shown.label}
          className="flex flex-col gap-3 min-h-0 flex-auto"
        >
          {shown.content}
        </section>
      )}
    </div>
  );
}
