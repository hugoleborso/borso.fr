import { GameIcon } from '@site/components/atoms/GameIcon';
import { NAVIGATION_TABS, type NavigationTab, type Screen } from '@site/lib/navigation.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BottomNavigationProps {
  readonly current: NavigationTab;
  readonly onOpen: (screen: Screen) => void;
}

const OPAQUE_BAR_WOULD_CROP_THE_LIVE_SEA = 'opacity-[.999]';

// @FollowsBlueprint organism-presentational
export function BottomNavigation({ current, onOpen }: BottomNavigationProps) {
  const { t } = useTranslation('common');
  return (
    <nav
      aria-label={t('nav.label')}
      className="on-panel px-safe while-typing:hidden pinned inset-x-0 bottom-0 isolate z-20 overflow-hidden peer-has-[[data-over-sea][open]]:opacity-0!"
    >
      <span
        aria-hidden="true"
        data-page-paper
        className={clsx(
          'bg-panel absolute inset-x-0 bottom-0 -z-10 h-dvh',
          OPAQUE_BAR_WOULD_CROP_THE_LIVE_SEA,
        )}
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
                  'pressable focus-ring text-nav flex h-15 w-full flex-col items-center justify-center rounded-panel',
                  isCurrent ? 'text-ink' : 'text-ink-soft font-medium',
                )}
              >
                <GameIcon
                  concept={entry.concept}
                  size={22}
                  className={isCurrent ? 'text-lagoon' : 'text-ink-soft'}
                />
                <span>{t(entry.labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
