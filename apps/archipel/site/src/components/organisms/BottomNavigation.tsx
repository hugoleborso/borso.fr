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
      className="bg-paper pb-safe px-safe fixed inset-x-0 bottom-0 z-20"
    >
      <ul className="flex gap-1.5 p-2 sm:mx-auto sm:max-w-md">
        {NAVIGATION_TABS.map((entry) => {
          const isCurrent = entry.tab === current;
          return (
            <li key={entry.tab} className="flex-1">
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => onOpen(entry.screen)}
                className={clsx(
                  'pressable rounded-panel shadow-button flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border text-sm',
                  isCurrent
                    ? 'bg-parchment border-gold'
                    : 'bg-parchment/70 border-parchment-edge/60',
                )}
              >
                <GameIcon concept={entry.concept} size={22} />
                <span>{t(entry.labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
