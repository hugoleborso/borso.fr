import { describe, expect, it } from 'vitest';
import { composeAccountEmail, composeAccountEmailSender } from './account-email.core';

const PREVIEW_SITE = 'https://last-loop-lepin-pr-7.preview.borso.fr';

// @FollowsBlueprint test-pure-unit
describe('composeAccountEmail', () => {
  it('writes the reset in French then English, with a link to the account page of the stage', () => {
    const link = `${PREVIEW_SITE}/compte?reset=a+b`;
    expect(
      composeAccountEmail(
        { kind: 'password-reset', to: 'lou@example.fr', name: 'Lou', token: 'a b' },
        PREVIEW_SITE,
      ),
    ).toEqual({
      to: 'lou@example.fr',
      subject: 'Last Loop Lépin · Choisis un nouveau mot de passe / Choose a new password',
      text: [
        'Bonjour Lou,',
        '',
        'Ouvre ce lien dans l’heure pour choisir un nouveau mot de passe Last Loop Lépin :',
        link,
        '',
        'Si tu n’as rien demandé, ignore ce message.',
        '',
        '---',
        '',
        'Hello Lou,',
        '',
        'Open this link within the hour to choose a new Last Loop Lépin password:',
        link,
        '',
        'If you asked for nothing, ignore this message.',
      ].join('\n'),
    });
  });

  it('refuses to write a verification, which the app never asks for', () => {
    expect(() =>
      composeAccountEmail(
        { kind: 'verification', to: 'lou@example.fr', name: 'Lou', token: 't' },
        PREVIEW_SITE,
      ),
    ).toThrow('Last Loop Lépin sends no verification e-mail');
  });
});

describe('composeAccountEmailSender', () => {
  it('names the race in front of the address', () => {
    expect(composeAccountEmailSender('compte@last-loop-lepin.borso.fr')).toBe(
      'Last Loop Lépin <compte@last-loop-lepin.borso.fr>',
    );
  });
});
