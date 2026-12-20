import { describe, expect, it } from 'vitest';
import {
  partitionLearnings,
  selectDestinationLook,
  selectLearningEffect,
} from './learning-board.core';

function learning(slug: string, status: string, createdOn: string) {
  return { slug, status, category: 'apprentissage', createdOn, expiresOn: '2026-01-01' };
}

describe('partitionLearnings', () => {
  it('keeps only learnings, pending ones past their expiry included, newest first in each part', () => {
    const proposals = [
      learning('2026-12-10-a', 'proposee', '2026-12-10'),
      learning('2026-12-13-b', 'proposee', '2026-12-13'),
      learning('2026-12-13-c', 'proposee', '2026-12-13'),
      learning('2026-12-11-d', 'acceptee', '2026-12-11'),
      learning('2026-12-12-e', 'refusee', '2026-12-12'),
      { ...learning('2026-12-14-f', 'proposee', '2026-12-14'), category: 'action' },
    ];
    const { pending, decided } = partitionLearnings(proposals, '2026-12-20');
    expect(pending.map((item) => item.slug)).toEqual([
      '2026-12-13-c',
      '2026-12-13-b',
      '2026-12-10-a',
    ]);
    expect(decided.map((item) => item.slug)).toEqual(['2026-12-12-e', '2026-12-11-d']);
  });
});

describe('selectDestinationLook', () => {
  it.each([
    ['controle', 'learnings.destination.check', '--color-danger'],
    ['skill', 'learnings.destination.skill', '--color-info'],
    ['regle', 'learnings.destination.rule', '--color-warning'],
    ['exemple', 'learnings.destination.example', '--color-patina'],
    ['sans-suite', 'learnings.destination.none', '--color-ink-faint'],
    ['', 'learnings.destination.other', '--color-line-strong'],
  ])('gives %s its label and its dot color', (destination, labelKey, colorVariable) => {
    expect(selectDestinationLook(destination)).toEqual({ labelKey, colorVariable });
  });
});

function diff(path: string): string {
  return `--- a/${path}\n+++ b/${path}\n+x`;
}

describe('selectLearningEffect', () => {
  it('names what an accepted learning changes, from its destination and its first changed file', () => {
    expect(
      selectLearningEffect({ destination: 'controle', diff: diff('scripts/curseurs.py') }),
    ).toEqual({
      key: 'learnings.effect.check',
      target: 'scripts/curseurs.py',
    });
    expect(selectLearningEffect({ destination: 'regle', diff: diff('regles/a.md') })?.key).toBe(
      'learnings.effect.rule',
    );
    expect(selectLearningEffect({ destination: 'exemple', diff: diff('ex/a.md') })?.key).toBe(
      'learnings.effect.example',
    );
    expect(selectLearningEffect({ destination: '', diff: diff('a.md') })?.key).toBe(
      'learnings.effect.other',
    );
  });

  it('names a skill by its folder, and a skill destination outside skills/ by its file', () => {
    expect(
      selectLearningEffect({ destination: 'skill', diff: diff('skills/creneaux/SKILL.md') }),
    ).toEqual({
      key: 'learnings.effect.skill',
      target: 'creneaux',
    });
    expect(selectLearningEffect({ destination: 'skill', diff: diff('regles/a.md') })).toEqual({
      key: 'learnings.effect.skill',
      target: 'regles/a.md',
    });
    expect(
      selectLearningEffect({ destination: 'controle', diff: diff('skills/creneaux/x.py') }),
    ).toEqual({
      key: 'learnings.effect.check',
      target: 'skills/creneaux/x.py',
    });
  });

  it('says « Aucun changement » for a learning without follow-up, and nothing without a changed file', () => {
    expect(selectLearningEffect({ destination: 'sans-suite', diff: '' })).toEqual({
      key: 'learnings.effect.none',
      target: '',
    });
    expect(selectLearningEffect({ destination: 'controle', diff: '-debut = 2025' })).toBeNull();
  });
});
