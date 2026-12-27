import type { GameState } from '@domain/game-state.types';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, inject } from 'vitest';
import { launchChromium } from '../../../scripts/browser/chromium.setup';
import {
  type ChangeSeat,
  openTable,
  TABLE_COLOURS,
  type ViewportSize,
} from './browser-table.test-utils';

const WITHOUT_LIVE_SEA = '--disable-3d-apis';
const FRAMES_AS_FAST_AS_THEY_ARE_DRAWN = ['--disable-frame-rate-limit', '--disable-gpu-vsync'];

interface Stage {
  readonly address: string;
  readonly browser: Browser;
}

type OpenStage = (
  state: GameState,
  motion?: 'reduce' | 'no-preference',
  changeSeat?: ChangeSeat,
) => ReturnType<typeof openTable>;

export function launchStage(): () => Stage {
  let browser: Browser | null = null;
  beforeAll(async () => {
    browser = await launchChromium([WITHOUT_LIVE_SEA, ...FRAMES_AS_FAST_AS_THEY_ARE_DRAWN]);
  });
  afterAll(async () => {
    await browser?.close();
  });
  return () => {
    if (browser === null) throw new Error('nothing is started');
    return { address: inject('siteAddress'), browser };
  };
}

// @FollowsBlueprint test-fixtures-object-mother
export function useStage(viewport: ViewportSize): OpenStage {
  const requireStage = launchStage();
  return async (state, motion = 'reduce', changeSeat) => {
    const { address, browser } = requireStage();
    return await openTable(browser, address, state, viewport, TABLE_COLOURS, motion, changeSeat);
  };
}
