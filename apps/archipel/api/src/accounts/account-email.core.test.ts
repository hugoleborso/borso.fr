import { describe, expect, it } from 'vitest';
import {
  buildAccountLink,
  composeAccountEmail,
  describeAccountEmailOutcome,
} from './account-email.core';

const SITE = 'https://archipel.borso.fr';

// @FollowsBlueprint test-pure-unit
describe('buildAccountLink', () => {
  it('sends a password reset to the account page with the token to reset', () => {
    expect(buildAccountLink('password-reset', 'a b', SITE)).toBe(
      'https://archipel.borso.fr/account?reset=a+b',
    );
  });
});

describe('composeAccountEmail', () => {
  it('writes the reset in French then English, to the address it names', () => {
    const message = composeAccountEmail(
      { kind: 'password-reset', to: 'ada@example.org', name: 'Ada', token: 't2' },
      SITE,
    );
    expect(message.to).toBe('ada@example.org');
    expect(message.subject).toBe(
      'Archipel · Choisis un nouveau mot de passe / Choose a new password',
    );
    expect(message.text).toBe(
      [
        'Bonjour Ada,',
        '',
        'Ouvre ce lien pour choisir un nouveau mot de passe Archipel :',
        'https://archipel.borso.fr/account?reset=t2',
        '',
        'Si tu n’as rien demandé, ignore ce message.',
        '',
        '---',
        '',
        'Hello Ada,',
        '',
        'Open this link to choose a new Archipel password:',
        'https://archipel.borso.fr/account?reset=t2',
        '',
        'If you asked for nothing, ignore this message.',
      ].join('\n'),
    );
  });
});

describe('describeAccountEmailOutcome', () => {
  it('names the message SES accepted', () => {
    expect(
      describeAccountEmailOutcome('password-reset', { outcome: 'sent', messageId: 'm-1' }),
    ).toEqual({ 'account.email_kind': 'password-reset', 'account.email_message_id': 'm-1' });
  });

  it('names the reason SES refused', () => {
    expect(
      describeAccountEmailOutcome('password-reset', { outcome: 'refused', reason: 'Throttling' }),
    ).toEqual({ 'account.email_kind': 'password-reset', 'account.email_refused': 'Throttling' });
  });
});
