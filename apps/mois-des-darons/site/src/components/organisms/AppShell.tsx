/** @Feature shell */

import type { CompetitionPhase } from '@domain/competition.types';
import type { ReactNode } from 'react';
import { openScreen, type ScreenName } from '../../lib/navigation.core';
import { navigateTo } from '../../lib/navigation.store';
import { InstallInvitation } from './InstallInvitation';
import { NavigationBar } from './NavigationBar';

interface AppShellProps {
  readonly screen: ScreenName;
  readonly phase: CompetitionPhase;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-shell
export function AppShell({ screen, phase, children }: AppShellProps) {
  return (
    <div className="flex min-h-svh flex-col px-safe pt-safe pb-bar lg:pb-0">
      <NavigationBar
        current={screen}
        phase={phase}
        onOpen={(opened) => {
          navigateTo(openScreen(opened));
        }}
      />
      <main className="flex flex-auto flex-col">{children}</main>
      <InstallInvitation />
    </div>
  );
}
