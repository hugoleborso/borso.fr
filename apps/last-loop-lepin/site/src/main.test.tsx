// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const loaded = vi.hoisted((): string[] => []);

vi.mock('@borso/shared/observability/browser-reporting', () => ({
  startErrorReporting: () => {
    loaded.push('error reporting');
  },
}));

vi.mock('@borso/shared/fitted-text/fitted-text', () => {
  loaded.push('fitted text');
  return { keepLargeTextInItsBox: () => undefined };
});

vi.mock('./App', () => {
  loaded.push('application');
  return { App: () => null };
});

// @FollowsBlueprint test-component-render
it('starts its error reporting before the rest of the application loads', async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => {
    await import('./main');
  });
  expect(loaded).toEqual(['error reporting', 'fitted text', 'application']);
});
