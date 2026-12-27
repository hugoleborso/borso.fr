import { writeSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { expect, it } from 'vitest';
import { type ViewportSize, waitUntilStill, startMain } from './browser-table.test-utils';
import { listContacts } from './contacts.test-utils';
import { useStage } from './table-stage.test-utils';

const openStage = useStage({ width: 375, height: 553 } satisfies ViewportSize);

function say(line: string): void {
  writeSync(2, `PROBE ${line}\n`);
}

// @FollowsBlueprint test-exhaustive-domain
it('says where the time of a drawn state goes', async () => {
  const table = await openStage(startMain('cities', 0));
  const { page } = table;
  say(
    `${page.context().browser()?.version()} ${cpus().length} cpus ${cpus()[0]?.model} load ${loadavg().join(' ')}`,
  );
  const time = async (name: string, run: () => Promise<unknown>) => {
    const times: number[] = [];
    for (let i = 0; i < 9; i += 1) {
      const start = performance.now();
      await run();
      times.push(performance.now() - start);
    }
    say(`${name} ${times.map((spent) => Math.round(spent)).join(' ')}`);
  };
  await time('round trip', async () => await page.evaluate(() => 1));
  await time(
    'frame',
    async () =>
      await page.evaluate(
        async () => await new Promise((resolve) => requestAnimationFrame(resolve)),
      ),
  );
  await time(
    'two frames',
    async () =>
      await page.evaluate(
        async () =>
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      ),
  );
  await time(
    'decode',
    async () =>
      await page.evaluate(async () => {
        const all = new Set(
          [...document.querySelectorAll('image')].map(({ href }) => href.baseVal),
        );
        await Promise.all(
          [...all].map(async (src) => await Object.assign(new Image(), { src }).decode()),
        );
      }),
  );
  await time('animations', async () => await page.evaluate(() => document.getAnimations().length));
  await time('still', async () => await waitUntilStill(page));
  await time('contacts', async () => await listContacts(page));
  await time('locator', async () => await page.locator('[data-revision]').waitFor());
  await time('refresh', async () => {
    const next = table.read().revision + 1;
    await table.show({ ...startMain('cities', next % 2 === 0 ? 0 : 1), revision: next });
  });
  await time('state only', async () => {
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  });
  await table.close();
  expect(table.sent).toEqual([]);
});
