import { afterEach, describe, expect, it, vi } from 'vitest';
import { startErrorReporting } from './error-reporting-loaded-later.setup';

const adapter = vi.hoisted(() => ({ isLoaded: false, startErrorReporting: vi.fn() }));

vi.mock('./error-reporting.adapter', () => {
  adapter.isLoaded = true;
  return adapter;
});

const SITE = { app: 'an-app', dsn: 'https://public-key@o1.ingest.de.sentry.io/2', stage: 'prod' };

afterEach(() => {
  vi.clearAllMocks();
});

// @FollowsBlueprint test-pure-unit
describe('startErrorReporting, loaded after the page', () => {
  it('does not load the SDK when no project is configured', async () => {
    startErrorReporting({ ...SITE, dsn: undefined });
    await vi.dynamicImportSettled();
    expect(adapter.isLoaded).toBe(false);
  });

  it('starts the reporting under the name of the app, and sends trace headers nowhere', async () => {
    startErrorReporting(SITE);
    await vi.waitFor(() => {
      expect(adapter.startErrorReporting).toHaveBeenCalledExactlyOnceWith({
        ...SITE,
        apiBase: null,
      });
    });
  });
});
