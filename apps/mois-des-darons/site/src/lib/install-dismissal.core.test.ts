import { describe, expect, it } from 'vitest';
import { composeInstallDismissal, isInstallDismissed } from './install-dismissal.core';

// @FollowsBlueprint test-pure-unit
describe('isInstallDismissed', () => {
  it('reads back what the dismissal wrote', () => {
    expect(isInstallDismissed(composeInstallDismissal())).toBe(true);
  });

  it.each([null, '', 'oui', '{"isDismissed":"oui"}', '{"isDismissed":false}'])(
    'still invites when the browser holds %j',
    (stored) => {
      expect(isInstallDismissed(stored)).toBe(false);
    },
  );
});
