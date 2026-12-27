import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { SuccessRow } from './components/molecules/SuccessRow';
import { AssistantConnections } from './components/organisms/AssistantConnections';
import { DayCalendar } from './components/organisms/DayCalendar';
import { DeclareSuccessForm } from './components/organisms/DeclareSuccessForm';
import { InstallInvitation } from './components/organisms/InstallInvitation';
import { ProofSheet } from './components/organisms/ProofSheet';
import { RaceChart } from './components/organisms/RaceChart';
import { TaskDetailSheet } from './components/organisms/TaskDetailSheet';
import { WonPointsPanel } from './components/organisms/WonPointsPanel';
import { stubModalDialogs } from './lib/modal-dialog.test-utils';
import { stubTextBoxes } from './lib/text-box.test-utils';

const LONGEST_TITLE = 'Accompagner les enfants '.repeat(4).slice(0, 80);
const LONGEST_PSEUDO = 'MAMMOUTH MOQUEUR';
const LONG_TEXT = 'Garder le reçu.\n'.repeat(30);
const ASSISTANT_NAME = 'Assistant personnel '.repeat(10).trim();
const SUCCESS = {
  id: 's1',
  task: { id: 'run', title: LONGEST_TITLE },
  declaredBy: { memberId: 'm1', pseudo: LONGEST_PSEUDO, photoVersion: null },
  declaredAt: '2027-01-17T10:00:00.000Z',
  points: 100,
  proof: 'visible',
  isProofAdminsOnly: false,
  isRefused: false,
} as const;
const VOTING = {
  id: 'voting',
  title: LONGEST_TITLE,
  detail: LONG_TEXT,
  limit: 'once',
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2027-01-16T17:00:00.000Z',
  status: { kind: 'voting', closesAt: '2027-01-17T17:00:00.000Z' },
  ownVote: null,
} as const;
const ADMIN = {
  memberId: 'm2',
  isAdmin: true,
  phase: 'running',
  now: new Date('2027-01-17T11:00:00.000Z'),
} as const;

function renderScreen(children: ReactNode): void {
  render(<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>);
}

function findShrinkingBand(text: string): Element | null {
  return screen.getByText(text).closest('[class*="container-type"]');
}

beforeAll(stubModalDialogs);

beforeEach(() => {
  Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ grants: [], ranking: [] }))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-component-render
describe('every screen fits', () => {
  it('reserves the room of the install invitation on the screen it shows on', () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5 });
    render(<InstallInvitation />);
    const { classList, dataset } = screen.getByRole('complementary');
    expect(dataset.installInvitation).toBeDefined();
    expect(classList.contains('h-(--install-height)')).toBe(true);
  });

  it('lets the photo give its room to the refusal under it', () => {
    renderScreen(
      <ProofSheet success={SUCCESS} canRefuse isRefusing onRefuse={vi.fn()} onClose={vi.fn()} />,
    );
    const { classList } = screen.getByRole('img', { name: /MAMMOUTH/u });
    expect(classList.contains('shrink')).toBe(true);
    expect(screen.getByLabelText('Motif').closest('form')?.className).toContain('shrink-0');
    expect(screen.getByRole('heading').className).toContain('--long-title-size');
  });

  it('lets the poster give its room to the photo and the button of a declaration', async () => {
    renderScreen(
      <DeclareSuccessForm
        choices={[{ id: 'run', title: LONGEST_TITLE, points: 100, isDone: false }]}
        taskId="run"
        onPick={vi.fn()}
        onDeclared={vi.fn()}
      />,
    );
    await userEvent.upload(
      screen.getByLabelText('Choisir une photo'),
      new File(['bytes'], 'course.png', { type: 'image/png' }),
    );
    const button = screen.getByRole('button', { name: "C'est fait" });
    const section = button.closest('section');
    expect(section?.className).toContain('flex-[1_1_0]');
    expect(section?.querySelector('[class*="container-type"]')?.classList).toContain('shrink');
    expect(screen.getByRole('heading', { level: 2 }).className).toContain('--long-title-size');
  });

  it('lets the poster of the points won give its room to the title and the button', () => {
    renderScreen(<WonPointsPanel success={SUCCESS} onOpenFeed={vi.fn()} />);
    expect(findShrinkingBand('+100')?.classList).toContain('shrink');
    const title = screen.getByRole('heading', { level: 1 });
    expect(title.className).toContain('text-[length:calc(1.875rem');
    expect(title.parentElement?.className).toContain('flex-[1_1_0]');
  });

  it('opens a long task description whole, with the vote still in the sheet', async () => {
    stubTextBoxes({ boxHeight: 48, textHeight: 720 });
    const onClose = vi.fn();
    renderScreen(
      <TaskDetailSheet
        task={VOTING}
        isDone={false}
        reader={ADMIN}
        onDeclare={vi.fn()}
        onClose={onClose}
      />,
    );
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByText(/Garder le reçu/u).className).toContain('line-clamp-2');
    expect(sheet.getByLabelText('Points')).toBeTruthy();
    await userEvent.click(sheet.getByRole('button', { name: 'Tout lire' }));
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe(LONG_TEXT);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the description of a task in the sheet while its limit is chosen', async () => {
    renderScreen(
      <TaskDetailSheet
        task={VOTING}
        isDone={false}
        reader={ADMIN}
        onDeclare={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Changer la limite' }));
    const description = screen.getByText(/Garder le reçu/u);
    expect(description.className).toContain('line-clamp-1');
    expect(description.closest('[class*=":hidden"]')).toBeNull();
  });

  it('leaves the room of the deletion to the limit while it is chosen', async () => {
    renderScreen(
      <TaskDetailSheet
        task={VOTING}
        isDone={false}
        reader={ADMIN}
        onDeclare={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const limitButton = screen.getByRole('button', { name: 'Changer la limite' });
    expect(screen.getByRole('button', { name: 'Supprimer cette tâche' })).toBeTruthy();
    await userEvent.click(limitButton);
    expect(screen.queryByRole('button', { name: 'Supprimer cette tâche' })).toBeNull();
    await userEvent.click(limitButton);
    expect(screen.getByRole('button', { name: 'Supprimer cette tâche' })).toBeTruthy();
  });

  it('says one thing about a vote, the refused number before the last failure', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    renderScreen(
      <TaskDetailSheet
        task={VOTING}
        isDone={false}
        reader={ADMIN}
        onDeclare={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText('Points'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Voter' }));
    await screen.findByText(/Pas de réseau/u);
    await userEvent.clear(screen.getByLabelText('Points'));
    expect(screen.queryByText(/Pas de réseau/u)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Voter' }));
    expect(screen.queryByText(/Pas de réseau/u)).toBeNull();
    expect(screen.getByLabelText('Points').getAttribute('aria-invalid')).toBe('true');
    await userEvent.type(screen.getByLabelText('Points'), '13');
    expect(screen.queryByText(/Pas de réseau/u)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    expect(await screen.findByText(/Pas de réseau/u)).toBeTruthy();
  });

  it('opens a long refusal reason whole from its first two lines', async () => {
    stubTextBoxes({ boxHeight: 46, textHeight: 230 });
    renderScreen(
      <SuccessRow
        success={{ ...SUCCESS, isRefused: true, refusalReason: LONG_TEXT }}
        day="2027-01-17"
        isLead={false}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByText(/Garder le reçu/u).className).toContain('line-clamp-2');
    await userEvent.click(screen.getByRole('button', { name: 'Tout lire' }));
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe(LONG_TEXT);
  });

  it('holds the name of an assistant in two lines, whole for a screen reader', async () => {
    const grant = { id: 'g1', clientName: ASSISTANT_NAME, createdAt: null };
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ grants: [grant] })));
    renderScreen(<AssistantConnections />);
    const name = await screen.findByText(ASSISTANT_NAME);
    expect(name.className).toContain('line-clamp-2');
    await userEvent.click(screen.getByRole('button', { name: `Déconnecter ${ASSISTANT_NAME}` }));
    const title = within(
      screen.getByRole('dialog', { name: new RegExp(ASSISTANT_NAME, 'u') }),
    ).getByRole('heading');
    expect(title.textContent).toContain(ASSISTANT_NAME);
    expect(title.className).toContain('line-clamp-2');
  });

  it.each([
    [999, 'text-xl'],
    [1_100, 'text-base'],
    [11_000, 'text-[0.8125rem]'],
  ])('writes a day of %i points small enough for its cell', (points, sizeClass) => {
    render(<DayCalendar days={[{ dayKey: '2027-01-01', points, successes: [] }]} />);
    const cell = screen.getByRole('button', { name: /1 janvier,/u });
    expect(within(cell).getByText(String(points)).classList.contains(sizeClass)).toBe(true);
  });

  it('ends a pseudo too wide for the race with an ellipsis, in readable letters', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(91);
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(160);
    const line = { memberId: 'm1', pseudo: LONGEST_PSEUDO, cumulativePoints: [100] };
    render(<RaceChart race={{ days: ['2027-01-01'], lines: [line] }} ownMemberId="m1" />);
    const name = screen.getByText(LONGEST_PSEUDO);
    expect(name.className).toContain('truncate');
    expect(Number.parseFloat(name.style.fontSize)).toBeGreaterThanOrEqual(11);
  });
});
