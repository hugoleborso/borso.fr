import { ScreenView } from '@site/components/atoms/ScreenView';
import { BottomNavigation } from '@site/components/organisms/BottomNavigation';
import { LagoonSea } from '@site/components/atoms/LagoonSea';
import { composeScreenPath, type Screen, selectNavigationTab } from '@site/lib/navigation.core';
import { navigateTo, replaceWith, useNavigation } from '@site/lib/navigation.store';
import type { ReactNode } from 'react';

interface AppShellProps {
  readonly renderScreen: (screen: Screen) => ReactNode;
  readonly surfaceOf: (screen: Screen) => 'paper' | 'table';
}

// @FollowsBlueprint organism-shell
export function AppShell({ renderScreen, surfaceOf }: AppShellProps) {
  const navigation = useNavigation();
  const tab = selectNavigationTab(navigation.screen);
  return (
    <>
      <LagoonSea />
      <ScreenView
        key={composeScreenPath(navigation.screen)}
        entrance={navigation.direction}
        surface={surfaceOf(navigation.screen)}
        hasNavigation={tab !== null}
      >
        {renderScreen(navigation.screen)}
      </ScreenView>
      {tab === null ? null : (
        <BottomNavigation
          current={tab}
          onOpen={(screen) => {
            const isHome = screen.name === 'home';
            if (isHome) replaceWith(screen);
            else navigateTo(screen);
          }}
        />
      )}
    </>
  );
}
