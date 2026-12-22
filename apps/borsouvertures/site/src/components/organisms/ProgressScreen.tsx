import type { AppScreenProps } from './screen.types';
import { StatsScreen } from './StatsScreen';

// @FollowsBlueprint organism-shell
export function ProgressScreen(props: AppScreenProps) {
  const { decks, deckId, skill, gameId } = props;
  return <StatsScreen decks={decks} deckId={deckId} skill={skill} gameId={gameId} />;
}
