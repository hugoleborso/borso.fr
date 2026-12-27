import type { GameState } from '@domain/game-state.types';
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll, inject } from 'vitest';
import {
  type ChangeSeat,
  openTable,
  TABLE_COLOURS,
  type ViewportSize,
} from './browser-table.test-utils';

const WITHOUT_LIVE_SEA = '--disable-3d-apis';
const FRAMES_AS_FAST_AS_THEY_ARE_DRAWN = ['--disable-frame-rate-limit', '--disable-gpu-vsync'];
const LETTERS_AS_WIDE_AS_ON_A_PHONE = '--font-render-hinting=none';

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
    browser = await chromium.launch({
      args: [WITHOUT_LIVE_SEA, LETTERS_AS_WIDE_AS_ON_A_PHONE, ...FRAMES_AS_FAST_AS_THEY_ARE_DRAWN],
    });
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
