import clsx from 'clsx';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TabStrip } from '../molecules/TabStrip';

export type LiveTab = 'map' | 'list' | 'feed';

const ID_PREFIX = 'live';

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
    <div className="flex min-h-0 flex-1 flex-col gap-3 short:gap-0.5">
      <div className="shrink-0 lg:hidden">
        <TabStrip
          idPrefix={ID_PREFIX}
          label={t('live.tabs.label')}
          options={LIVE_TABS.map((value) => ({ value, label: t(TAB_LABEL_KEY[value]) }))}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
        {LIVE_TABS.map((tab) => (
          <div
            key={tab}
            role="tabpanel"
            id={`${ID_PREFIX}-panel-${tab}`}
            aria-labelledby={`${ID_PREFIX}-tab-${tab}`}
            className={clsx(
              'min-h-0 min-w-0 flex-1 flex-col gap-3 short:gap-0.5',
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
