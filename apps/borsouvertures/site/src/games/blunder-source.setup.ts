import type { TrainingSource } from '@/training/training-card.types';
import { listBlunderCards } from './blunder-cards.core';
import { readGameAnalyses, readGameAnalysesRequest } from './game-analyses.store';
import { readPlayedGames, readPlayedGamesRequest } from './played-games.store';

// @FollowsBlueprint browser-edge-module
export async function readBlundersSourceRequest(gameId: string | null): Promise<TrainingSource> {
  await Promise.all([readPlayedGamesRequest(), readGameAnalysesRequest()]);
  const games = readPlayedGames().filter((game) => gameId === null || game.id === gameId);
  const cards = listBlunderCards(games, readGameAnalyses());
  return { listCards: () => cards };
}
