import { describe, expect, it } from 'vitest';
import {
  buildAccountLink,
  composeAccountEmail,
  describeAccountEmailOutcome,
  isSignUpUndone,
} from './account-email.core';

const SITE = 'https://archipel.borso.fr';

// @FollowsBlueprint test-pure-unit
describe('buildAccountLink', () => {
  it('sends a verification to the account page with the token to verify', () => {
    expect(buildAccountLink('verification', 'abc', SITE)).toBe(
      'https://archipel.borso.fr/account?verify=abc',
    );
  });

  it('sends a password reset to the account page with the token to reset', () => {
    expect(buildAccountLink('password-reset', 'a b', SITE)).toBe(
      'https://archipel.borso.fr/account?reset=a+b',
    );
  });
});

describe('composeAccountEmail', () => {
  it('writes the verification in French then English, to the address it names', () => {
    const message = composeAccountEmail(
      { kind: 'verification', to: 'ada@example.org', name: 'Ada', token: 't1' },
      SITE,
    );
    expect(message.to).toBe('ada@example.org');
    expect(message.subject).toBe('Archipel · Confirmez votre adresse / Confirm your address');
    expect(message.text).toBe(
      [
        'Bonjour Ada,',
        '',
        'Ouvrez ce lien pour confirmer l’adresse de votre compte Archipel :',
        'https://archipel.borso.fr/account?verify=t1',
        '',
        'Si vous n’avez pas créé de compte, ignorez ce message.',
        '',
        '---',
        '',
        'Hello Ada,',
        '',
        'Open this link to confirm the address of your Archipel account:',
        'https://archipel.borso.fr/account?verify=t1',
        '',
        'If you did not create an account, ignore this message.',
      ].join('\n'),
    );
  });

  it('writes the reset with its own words and link', () => {
    const message = composeAccountEmail(
      { kind: 'password-reset', to: 'ada@example.org', name: 'Ada', token: 't2' },
      SITE,
    );
    expect(message.subject).toBe(
      'Archipel · Choisissez un nouveau mot de passe / Choose a new password',
    );
    expect(message.text).toContain(
      'Ouvrez ce lien pour choisir un nouveau mot de passe Archipel :',
    );
    expect(message.text).toContain('Open this link to choose a new Archipel password:');
    expect(message.text).toContain('Si vous n’avez rien demandé, ignorez ce message.');
    expect(message.text).toContain('If you asked for nothing, ignore this message.');
    expect(message.text.startsWith('Bonjour Ada,')).toBe(true);
    expect(message.text).toContain('Hello Ada,');
    expect(message.text).toContain('https://archipel.borso.fr/account?reset=t2');
  });
});

describe('describeAccountEmailOutcome', () => {
  it('names the message SES accepted', () => {
    expect(
      describeAccountEmailOutcome('verification', { outcome: 'sent', messageId: 'm-1' }),
    ).toEqual({ 'account.email_kind': 'verification', 'account.email_message_id': 'm-1' });
  });

  it('names the reason SES refused', () => {
    expect(
      describeAccountEmailOutcome('password-reset', { outcome: 'refused', reason: 'Throttling' }),
    ).toEqual({ 'account.email_kind': 'password-reset', 'account.email_refused': 'Throttling' });
  });
});

describe('isSignUpUndone', () => {
  it('undoes a sign-up only when its confirmation e-mail was refused', () => {
    expect(isSignUpUndone('refused')).toBe(true);
    expect(isSignUpUndone('sent')).toBe(false);
    expect(isSignUpUndone('none')).toBe(false);
  });
});
