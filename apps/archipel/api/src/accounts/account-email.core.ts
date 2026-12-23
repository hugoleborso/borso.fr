import {
  type AccountEmailMessage,
  type BilingualAccountEmailWords,
  layOutAccountEmail,
} from '@borso/shared/account-handling/account-email';
import type {
  AccountEmail,
  AccountEmailKind,
} from '@borso/shared/account-handling/account-handling';

export const ACCOUNT_PAGE_PATH = '/account';

const LINK_PARAMETER_BY_KIND: Readonly<Record<AccountEmailKind, string>> = {
  verification: 'verify',
  'password-reset': 'reset',
};

const APP_NAME = 'Archipel';

const WORDS_BY_KIND: Readonly<Record<AccountEmailKind, BilingualAccountEmailWords>> = {
  verification: {
    fr: {
      subject: 'Confirme ton adresse',
      greeting: (name) => `Bonjour ${name},`,
      body: 'Ouvre ce lien pour confirmer l’adresse de ton compte Archipel :',
      ignore: 'Si tu n’as pas créé de compte, ignore ce message.',
    },
    en: {
      subject: 'Confirm your address',
      greeting: (name) => `Hello ${name},`,
      body: 'Open this link to confirm the address of your Archipel account:',
      ignore: 'If you did not create an account, ignore this message.',
    },
  },
  'password-reset': {
    fr: {
      subject: 'Choisis un nouveau mot de passe',
      greeting: (name) => `Bonjour ${name},`,
      body: 'Ouvre ce lien pour choisir un nouveau mot de passe Archipel :',
      ignore: 'Si tu n’as rien demandé, ignore ce message.',
    },
    en: {
      subject: 'Choose a new password',
      greeting: (name) => `Hello ${name},`,
      body: 'Open this link to choose a new Archipel password:',
      ignore: 'If you asked for nothing, ignore this message.',
    },
  },
};

// @FollowsBlueprint core-serializer
export function buildAccountLink(
  kind: AccountEmailKind,
  token: string,
  siteOrigin: string,
): string {
  const link = new URL(ACCOUNT_PAGE_PATH, siteOrigin);
  link.searchParams.set(LINK_PARAMETER_BY_KIND[kind], token);
  return link.toString();
}

export function composeAccountEmail(email: AccountEmail, siteOrigin: string): AccountEmailMessage {
  return layOutAccountEmail({
    appName: APP_NAME,
    to: email.to,
    name: email.name,
    link: buildAccountLink(email.kind, email.token, siteOrigin),
    words: WORDS_BY_KIND[email.kind],
  });
}

export function isSignUpUndone(emailDelivery: string): boolean {
  return emailDelivery === 'refused';
}
