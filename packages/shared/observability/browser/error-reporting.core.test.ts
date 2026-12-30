import { describe, expect, it } from 'vitest';
import { selectBrowserReportingSettings } from './error-reporting.core';

const DSN = 'https://public-key@o1.ingest.de.sentry.io/2';
const PROD_ORIGIN = 'https://an-app.borso.fr';
const PREVIEW_ORIGIN = 'https://an-app-pr-7.preview.borso.fr';
const PREVIEW_API = 'https://an-app-pr-7-api.preview.borso.fr';

function isMatchedByAny(targets: readonly RegExp[], url: string): boolean {
  return targets.some((target) => target.test(url));
}

function selectTracePropagationTargets(apiBase: unknown, pageOrigin: string): readonly RegExp[] {
  return (
    selectBrowserReportingSettings({ dsn: DSN, stage: 'prod', apiBase, pageOrigin })
      ?.tracePropagationTargets ?? []
  );
}

describe('selectBrowserReportingSettings', () => {
  it.each(['preview', 'integ', 'prod'])('reports and traces from the %s stage', (stage) => {
    expect(
      selectBrowserReportingSettings({ dsn: DSN, stage, apiBase: '', pageOrigin: PROD_ORIGIN }),
    ).toEqual({
      dsn: DSN,
      environment: stage,
      tracesSampleRate: 1,
      tracePropagationTargets: [/^https:\/\/an-app\.borso\.fr\/api\//],
    });
  });

  it.each([undefined, '', 42])('stays off when the project address is %s', (dsn) => {
    expect(
      selectBrowserReportingSettings({ dsn, stage: 'prod', apiBase: '', pageOrigin: PROD_ORIGIN }),
    ).toBeUndefined();
  });

  it.each([undefined, 'dev', 'test'])('stays off on the %s stage', (stage) => {
    expect(
      selectBrowserReportingSettings({ dsn: DSN, stage, apiBase: '', pageOrigin: PROD_ORIGIN }),
    ).toBeUndefined();
  });
});

describe('selectBrowserReportingSettings, for the hosts that receive trace headers', () => {
  it('sends trace headers to the API on the page origin when no API base is configured', () => {
    const targets = selectTracePropagationTargets(undefined, PROD_ORIGIN);

    expect(isMatchedByAny(targets, `${PROD_ORIGIN}/api/tasks?search=x`)).toBe(true);
    expect(isMatchedByAny(targets, `${PROD_ORIGIN}/assets/index.js`)).toBe(false);
    expect(isMatchedByAny(targets, 'https://an-app.borso.fr.attacker.example/api/tasks')).toBe(
      false,
    );
  });

  it('sends trace headers to the separate API host of a preview, and nowhere else', () => {
    const targets = selectTracePropagationTargets(`${PREVIEW_API}/`, PREVIEW_ORIGIN);

    expect(isMatchedByAny(targets, `${PREVIEW_API}/api/successes`)).toBe(true);
    expect(isMatchedByAny(targets, `${PREVIEW_ORIGIN}/api/successes`)).toBe(false);
    expect(
      isMatchedByAny(targets, 'https://an-app-prod-uploads.s3.eu-west-3.amazonaws.com/x'),
    ).toBe(false);
    expect(isMatchedByAny(targets, 'https://api.example.com/api/search')).toBe(false);
  });

  it('sends trace headers nowhere for a site that calls no API of its own', () => {
    expect(selectTracePropagationTargets(null, PROD_ORIGIN)).toEqual([]);
  });
});
