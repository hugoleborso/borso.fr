import clsx from 'clsx';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TabButton } from '../atoms/TabButton';

export type LiveTab = 'map' | 'list' | 'feed';

const LIVE_TABS: readonly LiveTab[] = ['map', 'list', 'feed'];

const TAB_LABEL_KEY = {
  map: 'live.tabs.map',
  list: 'live.tabs.list',
  feed: 'live.tabs.feed',
} as const;

const PANEL_CLASS_BY_STATE: Readonly<Record<'on' | 'off', string>> = {
  on: 'flex',
  off: 'hidden lg:flex',
};

const PANEL_PLACE_CLASS: Readonly<Record<LiveTab, string>> = {
  list: 'lg:col-start-1 lg:row-start-1',
  map: 'lg:col-start-2 lg:row-start-1',
  feed: 'lg:col-start-3 lg:row-start-1',
};

function stateOf(tab: LiveTab, selected: LiveTab): 'on' | 'off' {
  return tab === selected ? 'on' : 'off';
}

interface LiveTabsProps {
  readonly panels: Readonly<Record<LiveTab, ReactNode>>;
}

// @FollowsBlueprint organism-presentational
export function LiveTabs({ panels }: LiveTabsProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<LiveTab>('map');
  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={t('live.tabs.label')}
        className="grid grid-cols-3 border-b-2 border-ink lg:hidden"
      >
        {LIVE_TABS.map((tab) => (
          <TabButton
            key={tab}
            id={`live-tab-${tab}`}
            panelId={`live-panel-${tab}`}
            isSelected={tab === selected}
            onSelect={() => {
              setSelected(tab);
            }}
          >
            {t(TAB_LABEL_KEY[tab])}
          </TabButton>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
        {LIVE_TABS.map((tab) => (
          <div
            key={tab}
            role="tabpanel"
            id={`live-panel-${tab}`}
            aria-labelledby={`live-tab-${tab}`}
            className={clsx(
              'min-w-0 flex-col gap-4',
              PANEL_CLASS_BY_STATE[stateOf(tab, selected)],
              PANEL_PLACE_CLASS[tab],
            )}
          >
            {panels[tab]}
          </div>
        ))}
      </div>
    </div>
  );
}
