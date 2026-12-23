import type { AccountEmailKind } from './account-handling.core';

export interface AccountEmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

export type AccountEmailOutcome =
  | { readonly outcome: 'sent'; readonly messageId: string }
  | { readonly outcome: 'refused'; readonly reason: string };

export type DeliverAccountEmail = (message: AccountEmailMessage) => Promise<AccountEmailOutcome>;

export interface LocalisedAccountEmailWords {
  readonly subject: string;
  readonly greeting: (name: string) => string;
  readonly body: string;
  readonly ignore: string;
}

export interface BilingualAccountEmailWords {
  readonly fr: LocalisedAccountEmailWords;
  readonly en: LocalisedAccountEmailWords;
}

export interface AccountEmailLayout {
  readonly appName: string;
  readonly to: string;
  readonly name: string;
  readonly link: string;
  readonly words: BilingualAccountEmailWords;
}

function writeParagraphs(words: LocalisedAccountEmailWords, name: string, link: string): string {
  return [words.greeting(name), '', words.body, link, '', words.ignore].join('\n');
}

const NAME_WITH_A_NON_ASCII_CHARACTER = /^[^<]*[^<\p{ASCII}][^<]*(?= <)/u;

function encodeMimeWord(words: string): string {
  return `=?UTF-8?B?${Buffer.from(words).toString('base64')}?=`;
}

export function encodeSenderName(sender: string): string {
  return sender.replace(NAME_WITH_A_NON_ASCII_CHARACTER, encodeMimeWord);
}

// @FollowsBlueprint core-serializer
export function layOutAccountEmail(layout: AccountEmailLayout): AccountEmailMessage {
  const { appName, to, name, link, words } = layout;
  return {
    to,
    subject: `${appName} · ${words.fr.subject} / ${words.en.subject}`,
    text: [
      writeParagraphs(words.fr, name, link),
      '',
      '---',
      '',
      writeParagraphs(words.en, name, link),
    ].join('\n'),
  };
}

export function describeAccountEmailOutcome(
  kind: AccountEmailKind,
  outcome: AccountEmailOutcome,
): Readonly<Record<string, string>> {
  return outcome.outcome === 'sent'
    ? { 'account.email_kind': kind, 'account.email_message_id': outcome.messageId }
    : { 'account.email_kind': kind, 'account.email_refused': outcome.reason };
}
