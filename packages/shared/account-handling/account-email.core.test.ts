import { describe, expect, it } from 'vitest';
import {
  describeAccountEmailOutcome,
  encodeSenderName,
  layOutAccountEmail,
} from './account-email.core';

// @FollowsBlueprint test-pure-unit
describe('layOutAccountEmail', () => {
  it('writes French then English in one message, each with the greeting and the link', () => {
    expect(
      layOutAccountEmail({
        appName: 'Example',
        to: 'ada@example.org',
        name: 'Ada',
        link: 'https://example.org/account?reset=t1',
        words: {
          fr: {
            subject: 'Sujet',
            greeting: (name) => `Bonjour ${name},`,
            body: 'Ouvre ce lien :',
            ignore: 'Sinon, ignore ce message.',
          },
          en: {
            subject: 'Subject',
            greeting: (name) => `Hello ${name},`,
            body: 'Open this link:',
            ignore: 'Otherwise, ignore this message.',
          },
        },
      }),
    ).toEqual({
      to: 'ada@example.org',
      subject: 'Example · Sujet / Subject',
      text: [
        'Bonjour Ada,',
        '',
        'Ouvre ce lien :',
        'https://example.org/account?reset=t1',
        '',
        'Sinon, ignore ce message.',
        '',
        '---',
        '',
        'Hello Ada,',
        '',
        'Open this link:',
        'https://example.org/account?reset=t1',
        '',
        'Otherwise, ignore this message.',
      ].join('\n'),
    });
  });
});

describe('encodeSenderName', () => {
  it('encodes a name outside ASCII as a MIME encoded-word and keeps the address readable', () => {
    expect(encodeSenderName('Élan du Lépin <compte@example.org>')).toBe(
      '=?UTF-8?B?w4lsYW4gZHUgTMOpcGlu?= <compte@example.org>',
    );
  });

  it('leaves an ASCII name and a bare address as they are', () => {
    expect(encodeSenderName('Archipel <compte@example.org>')).toBe('Archipel <compte@example.org>');
    expect(encodeSenderName('compte@example.org')).toBe('compte@example.org');
  });

  it('never touches the address, even one outside ASCII', () => {
    expect(encodeSenderName('Archipel <compté@example.org>')).toBe('Archipel <compté@example.org>');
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
