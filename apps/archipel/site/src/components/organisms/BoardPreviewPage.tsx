import type { Action } from '@domain/action.types';
import { useMemo, useState } from 'react';
import { Board } from './Board';
import { LagoonSea } from '@site/components/atoms/LagoonSea';
import { buildFixtureView, readFixtureName, readFixtureStage } from './board-fixtures.core';

const FALLBACK_FIXTURE = 'base';

// @FollowsBlueprint organism-presentational
export function BoardPreviewPage() {
  const params = new URLSearchParams(window.location.search);
  const name = readFixtureName(params.get('board')) ?? FALLBACK_FIXTURE;
  const stage = readFixtureStage(params.get('stage'));
  const view = useMemo(() => buildFixtureView(name, stage), [name, stage]);
  const [lastAction, setLastAction] = useState<Action | null>(null);
  return (
    <main
      className="game-surface pt-safe pb-safe px-safe flex h-dvh flex-col overflow-hidden"
      data-last-action={JSON.stringify(lastAction)}
    >
      <LagoonSea />
      <div className="relative min-h-0 flex-1 p-2 sm:p-4">
        <Board view={view} onAction={setLastAction} />
      </div>
    </main>
  );
}
