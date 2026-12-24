import { describe, expect, it } from 'vitest';
import {
  describeRecipients,
  findDraft,
  partitionDrafts,
  selectDraftSheetIntents,
  selectChannelAppearance,
  selectDraftStatusAppearance,
  selectDroppedCount,
  selectReadyDraftsNewestFirst,
  splitRecipients,
  summarizeDraftBody,
} from './draft-board.core';

const ready = { slug: 'a', status: 'pret' };
const sent = { slug: 'b', status: 'envoye' };
const abandoned = { slug: 'c', status: 'abandonne' };

describe('selectReadyDraftsNewestFirst', () => {
  it('keeps the ready drafts, newest first, then by slug', () => {
    const drafts = [
      { slug: 'b-relance', status: 'pret', createdOn: '2026-12-05' },
      { slug: 'z-ancien', status: 'pret', createdOn: '2026-12-01' },
      { slug: 'envoye', status: 'envoye', createdOn: '2026-12-07' },
      { slug: 'a-relance', status: 'pret', createdOn: '2026-12-05' },
      { slug: 'c-neuf', status: 'pret', createdOn: '2026-12-06' },
    ];
    expect(selectReadyDraftsNewestFirst(drafts).map((draft) => draft.slug)).toEqual([
      'c-neuf',
      'a-relance',
      'b-relance',
      'z-ancien',
    ]);
  });
});

describe('partitionDrafts', () => {
  it('puts the ready drafts first and keeps the rest for the history, in order', () => {
    expect(partitionDrafts([sent, ready, abandoned])).toStrictEqual({
      ready: [ready],
      settled: [sent, abandoned],
    });
  });
});

describe('selectChannelAppearance', () => {
  it('gives each channel its icon and name, and a fallback for the others', () => {
    expect(selectChannelAppearance('gmail')).toEqual({
      icon: 'mail',
      labelKey: 'drafts.channel.gmail',
    });
    expect(selectChannelAppearance('slack').icon).toBe('hash');
    expect(selectChannelAppearance('linkedin').icon).toBe('briefcase');
    expect(selectChannelAppearance('whatsapp').icon).toBe('phone');
    expect(selectChannelAppearance('imessage').icon).toBe('smartphone');
    expect(selectChannelAppearance('autre')).toEqual({
      icon: 'send',
      labelKey: 'drafts.channel.other',
    });
  });
});

describe('selectDraftStatusAppearance', () => {
  it('names and colours each status, and an unknown one plainly', () => {
    expect(selectDraftStatusAppearance('pret')).toEqual({
      labelKey: 'drafts.status.ready',
      tone: 'bronze',
    });
    expect(selectDraftStatusAppearance('envoye')).toEqual({
      labelKey: 'drafts.status.sent',
      tone: 'success',
    });
    expect(selectDraftStatusAppearance('abandonne')).toEqual({
      labelKey: 'drafts.status.abandoned',
      tone: 'neutral',
    });
    expect(selectDraftStatusAppearance('brouillon')).toEqual({
      labelKey: 'drafts.status.other',
      tone: 'outline',
    });
  });
});

describe('summarizeDraftBody', () => {
  it('folds the text onto one line', () => {
    expect(summarizeDraftBody('  Bonjour Alice,\n\nOn se voit ?  ')).toBe(
      'Bonjour Alice, On se voit ?',
    );
  });
});

describe('findDraft', () => {
  it('finds a draft by its slug, or nothing', () => {
    expect(findDraft([ready, sent], 'b')).toBe(sent);
    expect(findDraft([ready, sent], 'z')).toBeNull();
  });
});

describe('describeRecipients', () => {
  it('joins the names of the recipients', () => {
    expect(describeRecipients([{ name: 'Alice' }, { name: 'Bruno' }])).toBe('Alice, Bruno');
  });
});

describe('selectDraftSheetIntents', () => {
  it('offers to copy, to open the link when there is one, and to settle a ready draft', () => {
    expect(selectDraftSheetIntents({ status: 'pret', link: 'https://x' })).toEqual([
      'copy',
      'open-link',
      'sent',
      'abandon',
    ]);
    expect(selectDraftSheetIntents({ status: 'envoye' })).toEqual(['copy']);
  });
});

describe('splitRecipients', () => {
  it('shows up to three, and past that the first two with the count of the others', () => {
    expect(splitRecipients(['a', 'b', 'c'], 0)).toEqual({
      shown: ['a', 'b', 'c'],
      hiddenCount: null,
    });
    expect(splitRecipients(['a', 'b', 'c', 'd'], 0)).toEqual({
      shown: ['a', 'b'],
      hiddenCount: 2,
    });
  });

  it('drops names on a low screen and counts them, down to the count alone', () => {
    expect(splitRecipients(['a', 'b', 'c'], 1)).toEqual({ shown: ['a', 'b'], hiddenCount: 1 });
    expect(splitRecipients(['a', 'b', 'c', 'd'], 1)).toEqual({ shown: ['a'], hiddenCount: 3 });
    expect(splitRecipients(['a'], 1)).toEqual({ shown: [], hiddenCount: 1 });
    expect(splitRecipients(['a', 'b', 'c', 'd'], 3)).toEqual({ shown: [], hiddenCount: 4 });
  });
});

describe('selectDroppedCount', () => {
  it('drops one more recipient while a long message has no room for a line and its chevron', () => {
    expect(selectDroppedCount(0, 103, 500)).toBe(1);
    expect(selectDroppedCount(1, 103, 500)).toBe(2);
    expect(selectDroppedCount(1, 104, 500)).toBe(1);
  });

  it('asks no more room for a short message than the message itself takes', () => {
    expect(selectDroppedCount(0, 61, 24)).toBe(1);
    expect(selectDroppedCount(0, 62, 24)).toBe(0);
  });

  it('drops nobody for a message without a text', () => {
    expect(selectDroppedCount(0, 0, 0)).toBe(0);
  });

  it('stops once no name is left to drop', () => {
    expect(selectDroppedCount(3, 0, 500)).toBe(3);
  });
});
