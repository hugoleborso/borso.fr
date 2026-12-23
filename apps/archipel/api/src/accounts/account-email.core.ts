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
  'password-reset': 'reset',
};

const APP_NAME = 'Archipel';

const WORDS_BY_KIND: Readonly<Record<AccountEmailKind, BilingualAccountEmailWords>> = {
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
