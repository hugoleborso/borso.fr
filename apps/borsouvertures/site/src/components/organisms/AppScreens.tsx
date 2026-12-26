import { use, useMemo } from 'react';
import { DecksLoadFailurePanel } from '@/components/molecules/DecksLoadFailurePanel';
import { readDecksRequest } from '@/decks/decks-resource.setup';
import type { ComponentByKind } from '@/lib/componentTable.types';
import {
  type AppScreenView,
  readScreenDeckId,
  readScreenGameId,
  readScreenLineName,
  readScreenSkill,
  selectAppScreenView,
} from '@/navigation/app-screen.core';
import { useAppScreen } from '@/navigation/navigation.store';
import { usePersonalDecks } from '@/personal-deck/personal-decks.hook';
import { CoachScreen } from './CoachScreen';
import { CreditsScreen } from './CreditsScreen';
import { DeckPage } from './DeckPage';
import { DecksScreen } from './DecksScreen';
import { ExploreScreen } from './ExploreScreen';
import { GamePage } from './GamePage';
import { GamesScreen } from './GamesScreen';
import { LineSession } from './LineSession';
import { ProgressScreen } from './ProgressScreen';
import { ReviewSession } from './ReviewSession';
import type { AppScreenProps } from './screen.types';
import { TrainScreen } from './TrainScreen';
import { TrainingSession } from './TrainingSession';

const SCREEN_BY_VIEW: ComponentByKind<AppScreenView, AppScreenProps> = {
  coach: CoachScreen,
  train: TrainScreen,
  games: GamesScreen,
  game: GamePage,
  progress: ProgressScreen,
  'training-session': TrainingSession,
  'review-session': ReviewSession,
  'line-session': LineSession,
  decks: DecksScreen,
  deck: DeckPage,
  explore: ExploreScreen,
  credits: CreditsScreen,
  'decks-load-failure': DecksLoadFailurePanel,
};

// @FollowsBlueprint component-lookup-table
export function AppScreens() {
  const load = use(readDecksRequest());
  const personalDecks = usePersonalDecks();
  const decks = useMemo(() => [...load.decks, ...personalDecks], [load.decks, personalDecks]);
  const screen = useAppScreen();
  const view = selectAppScreenView(
    screen,
    load.status === 'loaded',
    decks.map((deck) => deck.id),
  );
  const Screen = SCREEN_BY_VIEW[view];
  return (
    <Screen
      decks={decks}
      deckId={readScreenDeckId(screen)}
      lineName={readScreenLineName(screen)}
      skill={readScreenSkill(screen)}
      gameId={readScreenGameId(screen)}
    />
  );
}
