import { CountdownPanel } from '../components/organisms/CountdownPanel';
import { LoadFailure } from '../components/organisms/LoadFailure';
import {
  composeStandingsViewName,
  parseStandingsView,
} from '../components/organisms/standings-view.core';
import { StandingsBoard } from '../components/organisms/StandingsBoard';
import { openScreen } from '../lib/navigation.core';
import { navigateTo, openInPlace, replaceWith, usePlace } from '../lib/navigation.store';
import { useStandings } from '../lib/queries/standings.queries';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-one-screen-at-a-time
export function StandingsPage({ member, competition }: ScreenPageProps) {
  const { view } = usePlace();
  const standings = useStandings();

  if (competition.phase === 'before') {
    return (
      <CountdownPanel
        member={member}
        competition={competition}
        waiting={standings.data?.waiting ?? []}
        onOpenTasks={() => {
          navigateTo(openScreen('tasks'));
        }}
        onOpenBoards={() => {
          openInPlace(openScreen('boards'));
        }}
      />
    );
  }
  if (standings.data === undefined) {
    return standings.isError ? <LoadFailure onRetry={() => void standings.refetch()} /> : null;
  }
  return (
    <StandingsBoard
      member={member}
      phase={competition.phase}
      standings={standings.data}
      view={parseStandingsView(view)}
      onViewChange={(opened) => {
        replaceWith({ ...openScreen('standings'), view: composeStandingsViewName(opened) });
      }}
      onDeclare={() => {
        navigateTo(openScreen('declare'));
      }}
      onOpenBoard={(boardId) => {
        openInPlace({ ...openScreen('boards'), boardId });
      }}
    />
  );
}
