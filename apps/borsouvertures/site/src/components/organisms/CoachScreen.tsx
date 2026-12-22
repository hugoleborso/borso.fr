import type { AppScreenProps } from './screen.types';
import { TodayScreen } from './TodayScreen';

// @FollowsBlueprint organism-shell
export function CoachScreen(props: AppScreenProps) {
  const { decks, deckId, skill, gameId } = props;
  return <TodayScreen decks={decks} deckId={deckId} skill={skill} gameId={gameId} />;
}
