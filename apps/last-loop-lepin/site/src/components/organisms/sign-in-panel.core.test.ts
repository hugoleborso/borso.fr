import { describe, expect, it } from 'vitest';
import { describeSignInPanel, type SignInPanelFacts } from './sign-in-panel.core';

const AT_REST = { error: null, isPending: false };
const FACTS: SignInPanelFacts = {
  configuration: { data: { googleClientId: 'client-id', testSignIn: false } },
  google: AT_REST,
  test: AT_REST,
  latestAction: 'google',
};

// @FollowsBlueprint test-pure-unit
describe('describeSignInPanel', () => {
  it('offers Google where the stage has it', () => {
    expect(describeSignInPanel(FACTS)).toEqual({
      googleClientId: 'client-id',
      isTestSignInOpen: false,
      isMissingGoogleNoted: false,
      isSigningIn: false,
      failure: null,
    });
  });

  it('notes a missing Google only once read, and only where no test sign-in replaces it', () => {
    const bare = { data: { googleClientId: null, testSignIn: false } };
    const preview = { data: { googleClientId: null, testSignIn: true } };
    expect(describeSignInPanel({ ...FACTS, configuration: bare }).isMissingGoogleNoted).toBe(true);
    expect(describeSignInPanel({ ...FACTS, configuration: preview })).toMatchObject({
      isTestSignInOpen: true,
      isMissingGoogleNoted: false,
    });
  });

  it('promises nothing while the configuration is unread', () => {
    const unread = { ...FACTS, configuration: { data: undefined } };
    expect(describeSignInPanel(unread)).toMatchObject({
      googleClientId: null,
      isTestSignInOpen: false,
      isMissingGoogleNoted: false,
    });
  });

  it('says that a sign-in is leaving, whichever it is', () => {
    const leaving = { error: null, isPending: true };
    expect(describeSignInPanel({ ...FACTS, google: leaving }).isSigningIn).toBe(true);
    expect(describeSignInPanel({ ...FACTS, test: leaving }).isSigningIn).toBe(true);
  });

  it('shows the failure of the last thing tried, and leaves the password to its own form', () => {
    const google = { error: new Error('google'), isPending: false };
    const test = { error: new Error('test'), isPending: false };
    const failed = { ...FACTS, google, test };
    expect(describeSignInPanel(failed).failure).toBe(google.error);
    expect(describeSignInPanel({ ...failed, latestAction: 'test' }).failure).toBe(test.error);
    expect(describeSignInPanel({ ...failed, latestAction: 'password' }).failure).toBeNull();
  });
});
