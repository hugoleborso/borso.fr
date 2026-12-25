// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { closeActionSheet } from '../../lib/action-sheet.hook';
import { ActionSheet } from './ActionSheet';
import { BrainPageView } from './BrainPageView';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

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

const KITCHEN = 'second-brain/domaines/cuisine';
const PROJECT = 'second-brain/projets/serre';
const MEETING = 'second-brain/reunions/point-agathe';

const REVIEW = 'second-brain/projets/revue';
const NAMED = 'second-brain/personnes/berenice-de-castelnau';

const ANSWERS: Record<string, unknown> = {
  '/api/messages/claude-code': {
    repository: 'proprietaire/notes',
    environments: { talos: 'env_lecture', build: null },
  },
  [`/api/pages/${PERSON}`]: buildPage('Agathe Roussel', { type: 'personne', proximite: '4' }),
  [`/api/pages/${DOMAIN}`]: buildPage('Jardin', { type: 'domaine', proximite: '4' }),
  [`/api/pages/${KITCHEN}`]: {
    ...buildPage('Cuisine', { type: 'domaine', resume_le: '2026-10-20' }),
    summarizedOn: '2026-10-20',
  },
  [`/api/pages/${ORGANISATION}`]: buildPage('Atelier des Saules', {
    type: 'organisation',
    proximite: '0',
  }),
  [`/api/pages/${PROJECT}`]: {
    ...buildPage('Serre', { type: 'projet' }),
    markdown: '# Serre\n\nVitres à poser.\n',
    outgoingLinks: [DOMAIN, PERSON],
  },
  [`/api/pages/${REVIEW}`]: {
    ...buildPage('Revue', { type: 'projet', qui: `[[${NAMED}]]` }),
    markdown: `# Revue\n\nAvec [[${NAMED}]], [[${NAMED}|elle]] et [[a/page-absente]].\n`,
    incomingLinks: [NAMED],
    outgoingLinks: [NAMED, 'a/page-absente'],
    pageTitles: { [NAMED]: 'Bérénice de Castelnau' },
  },
  [`/api/pages/${MEETING}`]: {
    ...buildPage(`Point avec [[${PERSON}|Agathe]]`, { type: 'reunion' }),
    markdown: `Une note.\n\n# Point avec [[${PERSON}|Agathe]]\n\nVitres à poser.\n`,
  },
};

// @FollowsBlueprint test-component-render
describe('a page of the second brain', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(closeActionSheet);
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    fetchStub?.restore();
  });

  async function readChips(path: string, title: string): Promise<(string | null)[]> {
    fetchStub = stubFetch(
      async (request) =>
        await Promise.resolve(jsonResponse(ANSWERS[new URL(request.url).pathname] ?? FRESHNESS)),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <MemoryRouter>
          <BrainPageView path={path} />
          <ActionSheet />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { name: title });
    const [chipList] = await screen.findAllByRole('list');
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

  it('says the day of the summary once, on the chip that carries it', async () => {
    expect(await readChips(KITCHEN, 'Cuisine')).toContain('resume_le2026-10-20');
    expect(screen.queryByText(/Résumé/)).toBeNull();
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

  it('says a title written below other text once, with its link in place of the brackets', async () => {
    await readChips(MEETING, 'Point avec Agathe');
    expect(screen.getAllByText(/Point avec/)).toHaveLength(1);
    expect(screen.getByText('Une note.')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Agathe' }).getAttribute('href')).toBe(
      `/brain/page/${PERSON}`,
    );
  });

  it('shows the path of the page on a long press of its title', async () => {
    await readChips(MEETING, 'Point avec Agathe');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.pointerDown(screen.getByRole('heading'), { button: 0, clientX: 5, clientY: 5 });
    act(() => {
      vi.advanceTimersByTime(450);
    });
    const sheet = screen.getByRole('dialog', { name: 'Point avec Agathe' });
    expect(sheet.textContent).toContain(MEETING);
    fireEvent.pointerUp(screen.getByRole('heading'));
    fireEvent.click(screen.getByRole('heading'));
  });

  it('opens a text longer than the screen in the viewer on a tap', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    await readChips(PROJECT, 'Serre');
    fireEvent.click(screen.getByText('Vitres à poser.'));
    expect(screen.getByRole('dialog', { name: 'Serre' }).textContent).toContain('Vitres à poser.');
  });

  it('opens a title cut at two lines whole in the viewer, above a short text that fits', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function read(
      this: HTMLElement,
    ) {
      return this.querySelector('h1') === null ? 48 : 96;
    });
    await readChips(PROJECT, 'Serre');
    expect(document.querySelectorAll('[data-clipped]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('heading', { name: 'Serre' }));
    const viewer = screen.getByRole('dialog', { name: 'Serre' });
    expect(viewer.textContent).toBe('Serre');
    expect(viewer.querySelector('[data-text-viewer]')?.textContent).toBe('Serre');
  });

  it('names a linked page by its title in the chips, the text and both link lists', async () => {
    expect(await readChips(REVIEW, 'Revue')).toContain('quiBérénice de Castelnau');
    const readLinks = () => screen.getAllByRole('link').map((link) => link.textContent);
    expect(readLinks()).toStrictEqual(['Bérénice de Castelnau', 'elle', 'Page Absente']);
    fireEvent.click(screen.getByRole('button', { name: /Liens entrants/ }));
    expect(readLinks()).toStrictEqual(['Bérénice de Castelnau']);
    fireEvent.click(screen.getByRole('button', { name: /Liens sortants/ }));
    expect(readLinks()).toStrictEqual(['Bérénice de Castelnau', 'Page Absente']);
  });

  it('draws no tab on a page without any link', async () => {
    await readChips(DOMAIN, 'Jardin');
    expect(screen.queryByRole('group')).toBeNull();
  });
});
