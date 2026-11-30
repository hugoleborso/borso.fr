import { describe, expect, it } from 'vitest';
import {
  buildCompleteTodoOperation,
  buildDraftOperation,
  buildDraftSlug,
  buildFrictionLine,
  buildFrictionOperation,
  buildJournalOperation,
  buildTodoOperation,
} from './voice-operations.core';

const TODAY = '2026-11-29';
const FRICTION = {
  what: 'le vocal coupe au milieu',
  cause: 'réseau du train',
  culprit: 'SNCF',
};

// @FollowsBlueprint test-pure-unit
describe('the friction log', () => {
  it('writes one dated line keeping the owner’s words', () => {
    expect(buildFrictionLine(TODAY, FRICTION)).toBe(
      '- 2026-11-29 | le vocal coupe au milieu | réseau du train | en cause : SNCF',
    );
  });

  it('appends that line to etat/frictions', () => {
    expect(buildFrictionOperation(TODAY, FRICTION)).toEqual({
      op: 'document.append',
      slug: 'etat/frictions',
      line: '- 2026-11-29 | le vocal coupe au milieu | réseau du train | en cause : SNCF',
    });
  });
});

describe('buildTodoOperation', () => {
  it('adds to the personal list unless told otherwise, with no due date unless given', () => {
    const personalTodo = buildTodoOperation({ text: 'Appeler Alice' });
    expect(personalTodo).toEqual({ op: 'todo.add', list: 'personal', text: 'Appeler Alice' });
    expect(personalTodo).not.toHaveProperty('dueDate');
    expect(buildTodoOperation({ text: 'Relire', list: 'work', dueDate: '2026-12-01' })).toEqual({
      op: 'todo.add',
      list: 'work',
      text: 'Relire',
      dueDate: '2026-12-01',
    });
  });
});

describe('buildCompleteTodoOperation', () => {
  it('marks the todo done and leaves the date to the operation', () => {
    expect(buildCompleteTodoOperation('todo-1')).toEqual({
      op: 'todo.update',
      id: 'todo-1',
      done: true,
    });
  });
});

describe('buildJournalOperation', () => {
  it('appends a section to today’s journal', () => {
    expect(buildJournalOperation(TODAY, { heading: 'Vocal', markdown: 'Bonne journée.' })).toEqual({
      op: 'journal.append',
      slug: 'journal/2026-11-29',
      heading: 'Vocal',
      markdown: 'Bonne journée.',
    });
  });
});

describe('buildDraftSlug', () => {
  it.each([
    [
      'the subject, folded',
      { subject: 'Réunion de l’Atelier !', recipients: 'alice@acme.fr' },
      'etat/brouillons/2026-11-29-reunion-de-l-atelier-abc123',
    ],
    [
      'the recipients without a subject',
      { recipients: 'Alice Martin' },
      'etat/brouillons/2026-11-29-alice-martin-abc123',
    ],
    [
      'forty characters at most, never ending on a dash',
      { subject: `${'a'.repeat(39)} suite`, recipients: '' },
      `etat/brouillons/2026-11-29-${'a'.repeat(39)}-abc123`,
    ],
    [
      'nothing but the date when no word is left',
      { subject: '!!!', recipients: '' },
      'etat/brouillons/2026-11-29-abc123',
    ],
  ])('names a draft from %s', (_label, words, expected) => {
    expect(buildDraftSlug(TODAY, 'abc123', { channel: 'mail', body: '', ...words })).toBe(expected);
  });

  it('gives two drafts with one subject on one day two slugs', () => {
    const draft = { channel: 'mail', recipients: 'Alice', subject: 'Point', body: '' };
    expect(buildDraftSlug(TODAY, 'aaaaaa', draft)).not.toBe(buildDraftSlug(TODAY, 'bbbbbb', draft));
  });
});

describe('buildDraftOperation', () => {
  it('prepares a ready draft created today, carrying a subject only when given', () => {
    expect(
      buildDraftOperation(TODAY, 'abc123', {
        channel: 'mail',
        recipients: 'Alice',
        subject: 'Point',
        body: 'Bonjour',
      }),
    ).toEqual({
      op: 'draft.upsert',
      slug: 'etat/brouillons/2026-11-29-point-abc123',
      channel: 'mail',
      recipients: 'Alice',
      subject: 'Point',
      status: 'pret',
      createdOn: '2026-11-29',
      attributes: Object.fromEntries([
        ['type', 'brouillon'],
        ['canal', 'mail'],
        ['destinataire', 'Alice'],
        ['sujet', 'Point'],
        ['statut', 'pret'],
        ['cree', '2026-11-29'],
      ]),
      body: 'Bonjour',
    });
    const withoutSubject = buildDraftOperation(TODAY, 'abc123', {
      channel: 'sms',
      recipients: 'Bob',
      body: 'Salut',
    });
    expect(withoutSubject).not.toHaveProperty('subject');
    expect(withoutSubject.attributes).not.toHaveProperty('sujet');
  });
});
