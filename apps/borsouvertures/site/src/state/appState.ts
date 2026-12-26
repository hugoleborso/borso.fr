import { useSyncExternalStore } from 'react';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import type { CoachCharacterId } from '@/coach/coach-character.core';
import type { GameSite } from '@/games/played-game.types';
import type { OpponentStrengthId } from '@/opponent/opponent-strength.core';
import { pickGoal, type PickedGoal } from '@/ratings/daily-goal.core';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import type { PieceSetId } from '@/theme/piece-sets.utils';
import { drawPieceSet } from '@/theme/piece-drawings.setup';
import {
  addReturnFind,
  type FoundOnReturn,
  parsePersistedState,
  type PersistedState,
  type ReturnFind,
  type Side,
  stringifyPersistedState,
} from './persistedState.utils';

const STORAGE_KEY = 'borsouvertures.v1';

export type AppState = PersistedState;

const store: { state: AppState } = {
  state: parsePersistedState(deviceStorage.getItem(STORAGE_KEY)),
};
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSnapshot(): AppState {
  return store.state;
}

function update(next: Partial<AppState>): void {
  store.state = { ...store.state, ...next };
  deviceStorage.setItem(STORAGE_KEY, stringifyPersistedState(store.state));
  for (const listener of listeners) listener();
}

/**
 * @Blueprint persisted-store-module
 * @BlueprintName Persisted External Store Module
 * @BlueprintUsage Use for client state that several unrelated components read and that has to survive a reload.
 * @BlueprintDescription Keeps the state in one module level holder with a listener set, exposes it through `useSyncExternalStore` with `subscribe` and `readSnapshot` declared at module scope so a render never resubscribes, and funnels every write through a single `update` that replaces the object, mirrors it to storage, then notifies. The replacement is what makes the snapshot comparable by identity. Both storage calls go through the shared `deviceStorage`, which answers `null` and drops the write when private browsing or a full quota refuses, so the application still works without persistence and this module holds no `try`.
 */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, readSnapshot);
}

export function setSide(side: Side): void {
  update({ side });
}

export function setBoardStyle(boardStyle: BoardThemeId): void {
  update({ boardStyle });
}

export function setNewCardsPerDay(newCardsPerDay: number): void {
  update({ newCardsPerDay });
}

export function setOpponentStrength(opponentStrength: OpponentStrengthId): void {
  update({ opponentStrength });
}

export function setEvaluationBarShown(isEvaluationBarShown: boolean): void {
  update({ isEvaluationBarShown });
}

export function setMoveSoundOn(isMoveSoundOn: boolean): void {
  update({ isMoveSoundOn });
}

export function readOpponentStrength(): OpponentStrengthId {
  return store.state.opponentStrength;
}

export function setPlayerName(site: GameSite, playerName: string): void {
  update({ playerNames: { ...store.state.playerNames, [site]: playerName.trim() } });
}

export function readPlayerNames(): Readonly<Record<GameSite, string>> {
  return store.state.playerNames;
}

export function setPieceSet(pieceSet: PieceSetId): void {
  update({ pieceSet });
  drawPieceSet(pieceSet);
}

export function setCoachCharacter(coachCharacter: CoachCharacterId): void {
  update({ coachCharacter });
}

export function keepReturnFind(find: ReturnFind): void {
  update({ foundOnReturn: addReturnFind(store.state.foundOnReturn, find) });
}

export function readFoundOnReturn(): FoundOnReturn | null {
  return store.state.foundOnReturn;
}

export function keepPickedGoal(picked: PickedGoal): void {
  update({ pickedGoals: pickGoal(store.state.pickedGoals, picked) });
}

export function readPickedGoals(): readonly PickedGoal[] {
  return store.state.pickedGoals;
}

export function drawStoredPieceSet(): void {
  drawPieceSet(store.state.pieceSet);
}
