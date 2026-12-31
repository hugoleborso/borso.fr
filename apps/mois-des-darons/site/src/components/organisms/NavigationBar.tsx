/** @Feature shell */

import type { CompetitionPhase } from '@domain/competition.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import {
  type RailScreen,
  type ScreenName,
  selectRailScreen,
  selectRailScreens,
  selectScreenTitleKey,
} from '../../lib/navigation.core';
import { Icon, type IconName } from '../atoms/Icon';
import { Wordmark } from '../atoms/Wordmark';

const ICON_BY_SCREEN: Readonly<Record<RailScreen, IconName>> = {
  standings: 'standings',
  tasks: 'tasks',
  declare: 'done',
  feed: 'feed',
  me: 'me',
};

const LOOK_BY_KIND = {
  place: {
    item: 'flex-1 lg:flex-none',
    button: 'lg:px-4.5 lg:text-base',
    current: 'inset-shadow-[0_4px_0_var(--color-ink)] lg:inset-shadow-[0_-4px_0_var(--color-ink)]',
    icon: 'size-6 lg:size-5.5',
    strokeWidth: 2,
  },
  action: {
    item: 'flex-1 lg:absolute lg:inset-y-0 lg:right-0',
    button:
      'bg-brick text-paper hover:bg-brick-deep lg:px-8.5 lg:font-display lg:type-22 lg:font-normal lg:uppercase',
    current: 'inset-shadow-[0_4px_0_var(--color-ink)] lg:inset-shadow-[0_-4px_0_var(--color-ink)]',
    icon: 'size-6',
    strokeWidth: 3,
  },
} as const;

interface NavigationBarProps {
  readonly current: ScreenName;
  readonly phase: CompetitionPhase;
  readonly onOpen: (screen: RailScreen) => void;
}

// @FollowsBlueprint organism-presentational
export function NavigationBar({ current, phase, onOpen }: NavigationBarProps) {
  const { t } = useTranslation();
  const currentRailScreen = selectRailScreen(current);
  return (
    <nav
      aria-label={t('nav.label')}
      className="pinned inset-x-0 bottom-0 z-20 bg-butter px-safe pb-[env(safe-area-inset-bottom)] beside-sideways-board:hidden max-lg:while-typing:hidden lg:relative lg:flex lg:shrink-0 lg:items-center lg:pb-0 lg:pl-10"
    >
      <span className="hidden lg:block">
        <Wordmark />
      </span>
      <ul className="flex lg:flex-1 lg:justify-center lg:pr-46">
        {selectRailScreens(phase).map((screen) => {
          const isCurrent = screen === currentRailScreen;
          const look = LOOK_BY_KIND[screen === 'declare' ? 'action' : 'place'];
          return (
            <li key={screen} className={look.item}>
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => {
                  onOpen(screen);
                }}
                className={clsx(
                  'flex h-(--bar-height) w-full flex-col items-center justify-center gap-1.25 text-[min(0.75rem,3.4375vw)] leading-4 font-bold transition-colors focus-visible:-outline-offset-6 lg:h-19 lg:flex-row lg:gap-2.25',
                  look.button,
                  isCurrent ? look.current : null,
                )}
              >
                <Icon
                  name={ICON_BY_SCREEN[screen]}
                  className={look.icon}
                  strokeWidth={look.strokeWidth}
                />
                {t(selectScreenTitleKey(screen, phase))}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
