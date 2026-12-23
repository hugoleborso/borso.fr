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
import { Portrait } from '../atoms/Portrait';

const ICON_BY_SCREEN: Readonly<Record<Exclude<RailScreen, 'me'>, IconName>> = {
  standings: 'standings',
  tasks: 'tasks',
  declare: 'stamp',
  feed: 'feed',
};

interface BottomBarProps {
  readonly current: ScreenName;
  readonly phase: CompetitionPhase;
  readonly pseudo: string;
  readonly photoAddress: string | null;
  readonly onOpen: (screen: RailScreen) => void;
}

// @FollowsBlueprint organism-presentational
export function BottomBar({ current, phase, pseudo, photoAddress, onOpen }: BottomBarProps) {
  const { t } = useTranslation();
  const currentRailScreen = selectRailScreen(current);
  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-20 bg-bottle pb-[env(safe-area-inset-bottom)] shadow-rail"
    >
      <ul className="mx-auto flex max-w-lg px-1">
        {selectRailScreens(phase).map((screen) => {
          const isCurrent = screen === currentRailScreen;
          const isRaised = screen === 'declare';
          const isMember = screen === 'me';
          return (
            <li key={screen} className="flex-1">
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => {
                  onOpen(screen);
                }}
                className={clsx(
                  'flex h-16 w-full flex-col items-center justify-end gap-1 rounded-md pb-2 text-xs font-medium -outline-offset-4 focus-visible:outline-mustard',
                  isCurrent ? 'text-on-bottle' : 'text-on-bottle-soft hover:text-on-bottle',
                )}
              >
                <span
                  className={clsx(
                    'flex items-center justify-center transition-transform duration-150',
                    isRaised
                      ? '-mt-7 size-14 rounded-2xl bg-mustard text-ink shadow-knob active:translate-y-0.5'
                      : clsx('h-7 w-12 rounded-full', isCurrent ? 'bg-bottle-deep' : null),
                  )}
                >
                  {isMember ? (
                    <Portrait pseudo={pseudo} photoAddress={photoAddress} size="sm" />
                  ) : (
                    <Icon
                      name={ICON_BY_SCREEN[screen]}
                      className={isRaised ? 'size-7' : 'size-5'}
                    />
                  )}
                </span>
                {t(selectScreenTitleKey(screen, phase))}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
