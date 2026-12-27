import { expect, inject, it } from 'vitest';

// @FollowsBlueprint test-pure-unit
it('tests the React that ships, never the slower one of development', async () => {
  const address = inject('siteAddress');
  const html = await (await fetch(address)).text();
  const [, script = ''] = /src="([^"]+\.js)"/u.exec(html) ?? [];
  const code = await (await fetch(new URL(script, address))).text();
  expect(code).toContain('createRoot');
  expect(code).not.toContain('jsxDEV');
});
