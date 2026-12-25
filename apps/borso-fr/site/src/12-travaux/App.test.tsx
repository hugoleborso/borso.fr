// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { i18next } from '../i18n/i18n';
import { EDITION_2025 } from '../labours/labours-2025';
import {
  countChallengesOfKind,
  countUnfinishedChallenges,
  deriveEditionScore,
  formatScore,
} from '../labours/labours.core';
import { App } from './App';

// @FollowsBlueprint test-component-render
describe('the twelve labours page', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('reads in French, which is the language of the site', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Les douze travaux.');
    await userEvent.click(screen.getByRole('tab', { name: "L'année" }));
    expect(screen.getByText('Le projet')).toBeDefined();
  });

  it('opens on the month, with its twelve months and its challenges as one list', async () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Le mois' }).ariaSelected).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: '2025' }));
    expect(
      within(screen.getByRole('tabpanel')).getAllByRole('button', { pressed: false }),
    ).toHaveLength(11);
    const challenges = [...screen.getByRole('article').querySelectorAll('ol > li')];
    expect(challenges.map((challenge) => challenge.textContent)).toEqual([
      expect.stringContaining('Sport tous les jours'),
      expect.stringContaining('Smasher correctement au volley'),
    ]);
    expect(screen.queryByText('Bilan en cours')).toBeNull();
  });

  it('keeps the score of the year on its own tab when the edition changes', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('tab', { name: "L'année" }));
    expect(screen.getByText('Bilan en cours')).toBeDefined();
    expect(screen.queryByRole('article')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '2025' }));
    expect(screen.getByRole('heading', { level: 2, name: '2025' })).toBeDefined();
    const year = screen.getByRole('tabpanel').textContent;
    const score = deriveEditionScore(EDITION_2025);
    expect(year).toContain(`${formatScore(score.completed)}/${score.total}`);
    expect(year).toContain(i18next.t(EDITION_2025.titleKey));
    expect(year).toContain(i18next.t('twelve-labours.project.description'));
    expect(year).toContain(
      `${i18next.t('twelve-labours.stats.daily')}${countChallengesOfKind(EDITION_2025, 'daily')}`,
    );
    expect(year).toContain(
      `${i18next.t('twelve-labours.stats.one-shot')}${countChallengesOfKind(EDITION_2025, 'oneshot')}`,
    );
    expect(year).toContain(
      `${i18next.t('twelve-labours.stats.remaining')}${countUnfinishedChallenges(EDITION_2025)}`,
    );
    expect(screen.getByText('Bilan en cours')).toBeDefined();
  });

  it('shows the cover a month chose, even where no challenge carries it', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Avril/ }));
    const [cover] = [...screen.getByRole('article').querySelectorAll('ol > li img')];
    expect(cover?.getAttribute('src')).toBe('/media/12-travaux/avril-2026-carte.jpg');
  });

  it('gives each challenge its note, its photos, its links and its figures', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: '2025' }));
    await userEvent.click(screen.getByRole('button', { name: /Février/ }));
    expect(screen.getByRole('article').textContent).toContain('Barjavel, Gogol, Benzine');
    expect(screen.getByRole('article').textContent).toContain('7 / 14');
    await userEvent.click(screen.getByRole('button', { name: /Mars/ }));
    const march = screen.getByRole('article');
    expect(
      march.querySelector('img[src="/media/12-travaux/mars-2025-fleche-or-pin.jpg"]'),
    ).not.toBeNull();
    expect(within(march).getByRole('link').getAttribute('href')).toBe(
      'https://technique.esf.net/index.php?page=resultat&code=102154',
    );
  });

  it('offers one button per edition', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '2025' })).toBeDefined();
    expect(screen.getByRole('button', { name: '2026' })).toBeDefined();
  });

  it('brings the month a reader picks into focus', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: '2025' }));
    await userEvent.click(screen.getByRole('button', { name: /Mars/ }));
    const featured = screen.getByRole('article');
    expect(within(featured).getByRole('heading', { level: 2, name: 'Mars.' })).toBeDefined();
    expect(within(featured).getByText("Passer la Flèche d'Or")).toBeDefined();
  });
});
