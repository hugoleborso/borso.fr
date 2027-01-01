import { fileURLToPath } from 'node:url';
// eslint-disable-next-line no-restricted-imports -- this file is the launcher the rule names
import { type Browser, type BrowserContext, chromium, webkit } from 'playwright';

const SAME_LETTER_WIDTHS_ON_EVERY_MACHINE = '--font-render-hinting=none';
export const WITHOUT_3D = '--disable-3d-apis';
const SAME_FONTS_ON_EVERY_MACHINE = fileURLToPath(new URL('fonts.conf', import.meta.url));
const THIS_MACHINE_ONLY = { server: 'http://127.0.0.1:1', bypass: 'localhost,127.0.0.1' };
const ENGINES = { chromium, webkit } as const;

export type EngineName = keyof typeof ENGINES;

function describeLaunch(args: readonly string[]) {
  return {
    args: [SAME_LETTER_WIDTHS_ON_EVERY_MACHINE, ...args],
    env: { ...process.env, FONTCONFIG_FILE: SAME_FONTS_ON_EVERY_MACHINE },
  };
}

export async function launchChromium(args: readonly string[] = []): Promise<Browser> {
  return await chromium.launch({ ...describeLaunch(args), proxy: THIS_MACHINE_ONLY });
}

export async function launchChromiumOnline(): Promise<Browser> {
  if (process.env.VITEST !== undefined)
    throw new Error('a test stays on its machine, so launch its browser with launchChromium');
  return await chromium.launch(describeLaunch([]));
}

export async function launchEngine(name: EngineName): Promise<Browser> {
  return await ENGINES[name].launch({ proxy: THIS_MACHINE_ONLY });
}

export async function openProfile(name: EngineName, folder: string): Promise<BrowserContext> {
  return await ENGINES[name].launchPersistentContext(folder, { proxy: THIS_MACHINE_ONLY });
}
