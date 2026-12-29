import { fileURLToPath } from 'node:url';
// eslint-disable-next-line no-restricted-imports -- this file is the launcher the rule names
import { type Browser, chromium } from 'playwright';

const SAME_LETTER_WIDTHS_ON_EVERY_MACHINE = '--font-render-hinting=none';
export const WITHOUT_3D = '--disable-3d-apis';
const SAME_FONTS_ON_EVERY_MACHINE = fileURLToPath(new URL('fonts.conf', import.meta.url));

export async function launchChromium(args: readonly string[] = []): Promise<Browser> {
  return await chromium.launch({
    args: [SAME_LETTER_WIDTHS_ON_EVERY_MACHINE, ...args],
    env: { ...process.env, FONTCONFIG_FILE: SAME_FONTS_ON_EVERY_MACHINE },
  });
}
