import type { TrainingSource } from '@/training/training-card.types';
import { listBlunderCards } from './blunder-cards.core';
import { readGameAnalysesRequest } from './game-analyses.store';
import { readPlayedGames, readPlayedGamesRequest } from './played-games.store';
import { loadBookOfAnalyses, readReplayableAnalyses } from './replayable-analyses.setup';

// @FollowsBlueprint browser-edge-module
export async function readBlundersSourceRequest(gameId: string | null): Promise<TrainingSource> {
  await Promise.all([readPlayedGamesRequest(), readGameAnalysesRequest()]);
  await loadBookOfAnalyses();
  const games = readPlayedGames().filter((game) => gameId === null || game.id === gameId);
  const cards = listBlunderCards(games, readReplayableAnalyses());
  return { listCards: () => cards };
}
