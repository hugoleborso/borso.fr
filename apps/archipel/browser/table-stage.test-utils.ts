import type { GameState } from '@domain/game-state.types';
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll, inject } from 'vitest';
import { openTable, TABLE_COLOURS, type ViewportSize } from './browser-table.test-utils';

type OpenStage = (
  state: GameState,
  motion?: 'reduce' | 'no-preference',
) => ReturnType<typeof openTable>;

// @FollowsBlueprint test-fixtures-object-mother
export function useStage(viewport: ViewportSize): OpenStage {
  const stage: { browser: Browser | null } = { browser: null };

  beforeAll(async () => {
    stage.browser = await chromium.launch();
  });

  afterAll(async () => {
    await stage.browser?.close();
  });

  return async (state, motion = 'reduce') => {
    if (stage.browser === null) throw new Error('nothing is started');
    const address = inject('siteAddress');
    return await openTable(stage.browser, address, state, viewport, TABLE_COLOURS, motion);
  };
}
