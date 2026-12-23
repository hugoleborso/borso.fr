import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BrainPageView } from './BrainPageView';

const PERSON = 'second-brain/personnes/agathe-roussel';
const DOMAIN = 'second-brain/domaines/jardin';
const ORGANISATION = 'second-brain/organisations/atelier-des-saules';
const FRESHNESS = { generatedAt: null, lateCount: 0, pages: [] };

function buildPage(title: string, frontMatter: Record<string, string>) {
  return {
    title,
    markdown: `# ${title}\n`,
    frontMatter,
    summarizedOn: null,
    incomingLinks: [],
    outgoingLinks: [],
  };
}

const PROJECT = 'second-brain/projets/serre';

const PAGES: Record<string, unknown> = {
  [`/api/pages/${PERSON}`]: buildPage('Agathe Roussel', { type: 'personne', proximite: '4' }),
  [`/api/pages/${DOMAIN}`]: buildPage('Jardin', { type: 'domaine', proximite: '4' }),
  [`/api/pages/${ORGANISATION}`]: buildPage('Atelier des Saules', {
    type: 'organisation',
    proximite: '0',
  }),
  [`/api/pages/${PROJECT}`]: {
    ...buildPage('Serre', { type: 'projet' }),
    markdown: '# Serre\n\nVitres à poser.\n',
    outgoingLinks: [DOMAIN, PERSON],
  },
};

// @FollowsBlueprint test-component-render
describe('a page of the second brain', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    fetchStub?.restore();
  });

  async function readChips(path: string, title: string): Promise<(string | null)[]> {
    fetchStub = stubFetch(
      async (request) =>
        await Promise.resolve(jsonResponse(PAGES[new URL(request.url).pathname] ?? FRESHNESS)),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <MemoryRouter>
          <BrainPageView path={path} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { name: title });
    const [chipList] = screen.getAllByRole('list');
    return Array.from(chipList?.querySelectorAll('li') ?? [], (chip) => chip.textContent);
  }

  it('names the closeness of a person after its number', async () => {
    expect(await readChips(PERSON, 'Agathe Roussel')).toStrictEqual([
      'typepersonne',
      'proximite4 · Proches',
    ]);
  });

  it('names the closeness of a domain after its number, in the names of what is not a person', async () => {
    expect(await readChips(DOMAIN, 'Jardin')).toStrictEqual([
      'typedomaine',
      'proximite4 · Important',
    ]);
  });

  it('names a closeness of 0 on an organisation', async () => {
    expect(await readChips(ORGANISATION, 'Atelier des Saules')).toStrictEqual([
      'typeorganisation',
      'proximite0 · Périphérie',
    ]);
  });

  it('reads in tabs, a tab without a link left out, its title said once in place of the path', async () => {
    await readChips(PROJECT, 'Serre');
    expect(screen.getAllByText('Serre')).toHaveLength(1);
    expect(screen.queryByText(PROJECT)).toBeNull();
    const tabs = Array.from(
      screen.getByRole('group', { name: 'Onglets' }).querySelectorAll('button'),
      (tab) => tab.textContent,
    );
    expect(tabs).toStrictEqual(['Page', 'Liens sortants\n2']);
    expect(screen.getByText('Vitres à poser.')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Liens sortants/ }));
    expect(screen.queryByText('Vitres à poser.')).toBeNull();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toStrictEqual([
      'Jardin',
      'Agathe Roussel',
    ]);
  });

  it('draws no tab on a page without any link', async () => {
    await readChips(DOMAIN, 'Jardin');
    expect(screen.queryByRole('group')).toBeNull();
  });
});
