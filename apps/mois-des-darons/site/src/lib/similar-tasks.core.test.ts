import { describe, expect, it } from 'vitest';
import { selectSimilarTasks } from './similar-tasks.core';

const TASKS = [
  'Donner son sang',
  "Aller chez l'ophtalmo",
  'Aller chez le dentiste',
  'Prendre un rendez-vous chez le dentiste',
  'Aller chez le médecin généraliste pour un check-up',
  'Dégivrer le congélateur',
  'Nettoyer derrière le frigo',
  "Préparer sa déclaration d'impôt",
  'Ouvrir un PEA',
  'Faire les comptes',
  'Porter ses cartons',
  'Se voir',
].map((title) => ({ title }));

function listSimilarTitles(title: string): readonly string[] {
  return selectSimilarTasks(TASKS, title).map((task) => task.title);
}

// @FollowsBlueprint test-pure-unit
describe('selectSimilarTasks', () => {
  it.each([
    ['Don du sang', 'Donner son sang'],
    ['DONNER MON SANG !', 'Donner son sang'],
    ['Degivrer le congelateur', 'Dégivrer le congélateur'],
    ['Préparer sa déclaration'.normalize('NFD'), "Préparer sa déclaration d'impôt"],
    ["Aller chez l'ophtalmologue", "Aller chez l'ophtalmo"],
    ['Se voir', 'Se voir'],
    ['Congélo à dégivrer', 'Dégivrer le congélateur'],
    ['Aller chez le médecin', 'Aller chez le médecin généraliste pour un check-up'],
    ['Nettoyer le frigo et nettoyer le four', 'Nettoyer derrière le frigo'],
  ])('finds for « %s » the task « %s »', (typed, existing) => {
    expect(listSimilarTitles(typed)).toEqual([existing]);
  });

  it.each([
    'Aller chez le coiffeur',
    'Faire du sport',
    'Ouvrir un livret A',
    'Nettoyer les vitres',
    'Trier une carte',
    'Cartes',
    'Nettoyer le comptoir',
    'Aller chez soi',
    '!',
  ])('does not find a task for « %s »', (typed) => {
    expect(listSimilarTitles(typed)).toEqual([]);
  });

  it('shows the closest task first', () => {
    expect(listSimilarTitles('Rendez-vous dentiste')).toEqual([
      'Prendre un rendez-vous chez le dentiste',
      'Aller chez le dentiste',
    ]);
  });

  it('shows three tasks at most', () => {
    const tasks = ['Laver un', 'Laver deux', 'Laver trois', 'Laver quatre'].map((title) => ({
      title,
    }));
    expect(selectSimilarTasks(tasks, 'Laver')).toHaveLength(3);
  });
});
