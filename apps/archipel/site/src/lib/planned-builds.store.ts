import { useSyncExternalStore } from 'react';
import type { PlannedBuild } from './planned-builds.core';

interface GamePlans {
  readonly code: string;
  readonly plans: readonly PlannedBuild[];
}

const NO_PLANS: readonly PlannedBuild[] = [];
const listeners = new Set<() => void>();
let current: GamePlans = { code: '', plans: NO_PLANS };

export function updatePlans(
  code: string,
  change: (plans: readonly PlannedBuild[]) => readonly PlannedBuild[],
): void {
  current = { code, plans: change(current.code === code ? current.plans : NO_PLANS) };
  listeners.forEach((listener) => listener());
}

function subscribeToPlans(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function readPlans(): GamePlans {
  return current;
}

// @FollowsBlueprint hook-external-store
export function usePlannedBuilds(code: string): readonly PlannedBuild[] {
  const shown = useSyncExternalStore(subscribeToPlans, readPlans, readPlans);
  return shown.code === code ? shown.plans : NO_PLANS;
}
