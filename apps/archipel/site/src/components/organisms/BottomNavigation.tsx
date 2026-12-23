import { GameIcon } from '@site/components/atoms/GameIcon';
import { NAVIGATION_TABS, type NavigationTab, type Screen } from '@site/lib/navigation.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BottomNavigationProps {
  readonly current: NavigationTab;
  readonly onOpen: (screen: Screen) => void;
}

// @FollowsBlueprint organism-presentational
export function BottomNavigation({ current, onOpen }: BottomNavigationProps) {
  const { t } = useTranslation('common');
  return (
    <nav
      aria-label={t('nav.label')}
      className="px-safe fixed inset-x-0 bottom-0 isolate z-20 overflow-hidden"
    >
      <span
        aria-hidden="true"
        data-page-paper
        className="bg-paper absolute inset-x-0 bottom-0 -z-10 h-dvh"
      />
      <ul className="pb-safe-gap flex gap-1.5 px-2 pt-[5px] sm:mx-auto sm:max-w-md">
        {NAVIGATION_TABS.map((entry) => {
          const isCurrent = entry.tab === current;
          return (
            <li key={entry.tab} className="flex-1">
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => onOpen(entry.screen)}
                className={clsx(
                  'pressable rounded-panel text-nav flex h-15 w-full flex-col items-center justify-center',
                  isCurrent
                    ? 'bg-parchment border-gold text-ink border-2'
                    : 'bg-parchment-sunk border-parchment-edge text-ink-soft border-[1.5px]',
                )}
              >
                <GameIcon concept={entry.concept} size={22} className="text-ink" />
                <span>{t(entry.labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
