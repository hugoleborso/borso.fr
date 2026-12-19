import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURRENT_WAIVER_VERSION, findWaiverText, WAIVER_TEXTS } from './waiver-text.core';

function sha256Of(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const PINNED_SHA256_BY_VERSION: Readonly<Record<string, string>> = {
  '2027-01': 'af722f73f78947f122c08495551ce4327f7eaa6c3c534a77a8a0b8ad3fe443c8',
};

// @FollowsBlueprint test-pure-unit
describe('waiver text', () => {
  it('keeps every version a runner accepted, word for word', () => {
    expect(
      Object.fromEntries(WAIVER_TEXTS.map((waiver) => [waiver.version, sha256Of(waiver.text)])),
    ).toEqual(PINNED_SHA256_BY_VERSION);
  });

  it('finds the current version and nothing for a version it never had', () => {
    expect(findWaiverText(CURRENT_WAIVER_VERSION)?.text).toContain('décharge');
    expect(findWaiverText('1999-01')).toBeNull();
  });

  it('covers the rules, the risks, the licence or PPS switch and the insurance notice', () => {
    const current = findWaiverText(CURRENT_WAIVER_VERSION)?.text ?? '';
    expect(current).toMatch(/Le règlement/);
    expect(current).toMatch(/Les risques/);
    expect(current).toMatch(/PPS/);
    expect(current).toMatch(/assurance individuelle accident/);
  });
});
