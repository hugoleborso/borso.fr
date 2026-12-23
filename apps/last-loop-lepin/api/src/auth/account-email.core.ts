import {
  type AccountEmailMessage,
  type BilingualAccountEmailWords,
  layOutAccountEmail,
} from '@borso/shared/account-handling/account-email';
import type { AccountEmail } from '@borso/shared/account-handling/account-handling';
import { buildPasswordResetLink } from '@domain/password-reset-link.core';

const APP_NAME = 'Last Loop Lépin';

const PASSWORD_RESET_WORDS: BilingualAccountEmailWords = {
  fr: {
    subject: 'Choisis un nouveau mot de passe',
    greeting: (name) => `Bonjour ${name},`,
    body: 'Ouvre ce lien dans l’heure pour choisir un nouveau mot de passe Last Loop Lépin :',
    ignore: 'Si tu n’as rien demandé, ignore ce message.',
  },
  en: {
    subject: 'Choose a new password',
    greeting: (name) => `Hello ${name},`,
    body: 'Open this link within the hour to choose a new Last Loop Lépin password:',
    ignore: 'If you asked for nothing, ignore this message.',
  },
};

export function composeAccountEmailSender(address: string): string {
  return `${APP_NAME} <${address}>`;
}

// @FollowsBlueprint core-serializer
export function composeAccountEmail(email: AccountEmail, siteOrigin: string): AccountEmailMessage {
  if (email.kind !== 'password-reset') {
    throw new Error(`Last Loop Lépin sends no ${email.kind} e-mail`);
  }
  return layOutAccountEmail({
    appName: APP_NAME,
    to: email.to,
    name: email.name,
    link: buildPasswordResetLink(email.token, siteOrigin),
    words: PASSWORD_RESET_WORDS,
  });
}
