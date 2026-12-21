import type { WideEventFields } from '../helpers/observability/wide-event.core';
import type {
  AccountEmail,
  AccountEmailKind,
} from '@borso/shared/account-handling/account-handling';

export const ACCOUNT_PAGE_PATH = '/account';

const LINK_PARAMETER_BY_KIND: Readonly<Record<AccountEmailKind, string>> = {
  verification: 'verify',
  'password-reset': 'reset',
};

interface LocalisedWords {
  readonly subject: string;
  readonly greeting: (name: string) => string;
  readonly body: string;
  readonly ignore: string;
}

type Locale = 'fr' | 'en';

const WORDS_BY_KIND: Readonly<Record<AccountEmailKind, Readonly<Record<Locale, LocalisedWords>>>> =
  {
    verification: {
      fr: {
        subject: 'Confirmez votre adresse',
        greeting: (name) => `Bonjour ${name},`,
        body: 'Ouvrez ce lien pour confirmer l’adresse de votre compte Archipel :',
        ignore: 'Si vous n’avez pas créé de compte, ignorez ce message.',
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
        subject: 'Choisissez un nouveau mot de passe',
        greeting: (name) => `Bonjour ${name},`,
        body: 'Ouvrez ce lien pour choisir un nouveau mot de passe Archipel :',
        ignore: 'Si vous n’avez rien demandé, ignorez ce message.',
      },
      en: {
        subject: 'Choose a new password',
        greeting: (name) => `Hello ${name},`,
        body: 'Open this link to choose a new Archipel password:',
        ignore: 'If you asked for nothing, ignore this message.',
      },
    },
  };

export interface AccountEmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

export type AccountEmailOutcome =
  | { readonly outcome: 'sent'; readonly messageId: string }
  | { readonly outcome: 'refused'; readonly reason: string };

export type DeliverAccountEmail = (message: AccountEmailMessage) => Promise<AccountEmailOutcome>;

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

function writeParagraphs(words: LocalisedWords, name: string, link: string): string {
  return [words.greeting(name), '', words.body, link, '', words.ignore].join('\n');
}

export function composeAccountEmail(email: AccountEmail, siteOrigin: string): AccountEmailMessage {
  const words = WORDS_BY_KIND[email.kind];
  const link = buildAccountLink(email.kind, email.token, siteOrigin);
  return {
    to: email.to,
    subject: `Archipel · ${words.fr.subject} / ${words.en.subject}`,
    text: [
      writeParagraphs(words.fr, email.name, link),
      '',
      '---',
      '',
      writeParagraphs(words.en, email.name, link),
    ].join('\n'),
  };
}

export function describeAccountEmailOutcome(
  kind: AccountEmailKind,
  outcome: AccountEmailOutcome,
): WideEventFields {
  return outcome.outcome === 'sent'
    ? { 'account.email_kind': kind, 'account.email_message_id': outcome.messageId }
    : { 'account.email_kind': kind, 'account.email_refused': outcome.reason };
}

export function isSignUpUndone(emailDelivery: string): boolean {
  return emailDelivery === 'refused';
}
