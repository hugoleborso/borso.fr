import { parseMeView, type MeView, selectMePlace } from '../components/organisms/me-view.core';
import { MeBoard } from '../components/organisms/MeBoard';
import { openScreen, type Place } from '../lib/navigation.core';
import { navigateTo, replaceWith, usePlace } from '../lib/navigation.store';
import type { ScreenPageProps } from './screen-page.types';

function composeMePlace(view: MeView): Place {
  return { ...openScreen('me'), ...selectMePlace(view) };
}

// @FollowsBlueprint route-one-screen-at-a-time
export function MePage({ member, competition }: ScreenPageProps) {
  const place = usePlace();
  return (
    <MeBoard
      member={member}
      phase={competition.phase}
      view={parseMeView(place, member.isAdmin)}
      onOpen={(view) => {
        navigateTo(composeMePlace(view));
      }}
      onSwitch={(view) => {
        replaceWith(composeMePlace(view));
      }}
      onSignedOut={() => {
        replaceWith(openScreen('standings'));
      }}
    />
  );
}
