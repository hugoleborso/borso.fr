import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { SegmentedChoice } from './components/atoms/SegmentedChoice';
import { Button } from './components/atoms/Button';
import { Starburst } from './components/atoms/Starburst';
import { GoalStarburst } from './components/organisms/GoalStarburst';
import { DeclareSuccessForm } from './components/organisms/DeclareSuccessForm';
import { OwnPoster } from './components/organisms/OwnPoster';
import { ProofSheet } from './components/organisms/ProofSheet';
import { stubModalDialogs } from './lib/modal-dialog.test-utils';
import { EntrancePage } from './routes/EntrancePage';
import { GoalInvitationPage } from './routes/GoalInvitationPage';
import {
  measureClassLength,
  measureCssLength,
  readUtilityValue,
} from './styles/css-length.test-utils';

const SAFARI = { width: 375, height: 540 };
const INVITED = { ...SAFARI, hasInstallInvitation: true };
const TITLE = 'Accompagner les enfants '.repeat(4).slice(0, 80);
const POSTER_EMS = 39.8;
const TABS = 44;
const TEXT_LINE = 20;
const NOTE_GAP = 6;
const FIELD = TEXT_LINE + NOTE_GAP + 50;
const TWO_LINE_FIELD = TEXT_LINE + NOTE_GAP + 74;
const NOTE = NOTE_GAP + TEXT_LINE;
const PORTRAIT = 44;
const TITLE_LEADING = 1.25;
const SMALLEST_TAP_TARGET = 44;
const SMALLEST_TEXT = 11;

const token = (name: string, window = SAFARI) => measureCssLength(`var(${name})`, window);
const sum = (lengths: readonly number[]) => lengths.reduce((total, length) => total + length, 0);

function renderScreen(children: ReactNode): void {
  render(<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>);
}

function getClosest(element: Element, selector: string): Element {
  const found = element.closest(selector);
  if (found === null) throw new Error(`nothing matches ${selector}`);
  return found;
}

function measureAroundTheEntrance(form: Element): number {
  const poster =
    POSTER_EMS * measureCssLength(readUtilityValue('text-poster-phone', 'font-size'), SAFARI);
  const paper = getClosest(form, '.pb-safe');
  const bottom = measureCssLength(readUtilityValue('pb-safe', 'padding-bottom'), SAFARI);
  return poster + measureClassLength(paper, 'pt', SAFARI) + bottom;
}

beforeAll(stubModalDialogs);

beforeEach(() => {
  Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('a small phone in Safari, its bars shown', () => {
  it('holds a sign-up with two field errors', async () => {
    renderScreen(<EntrancePage onSignedUp={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Rejoindre le défi' });
    await userEvent.click(button);
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
    const form = getClosest(button, 'form');
    const height = sum([
      measureAroundTheEntrance(form),
      TABS,
      2 * (FIELD + NOTE),
      3 * measureClassLength(form, 'gap', SAFARI),
      measureClassLength(button, 'min-h', SAFARI),
    ]);
    expect(height).toBeLessThanOrEqual(SAFARI.height);
  });

  it('keeps the band of the poster above its icons on a phone held sideways', () => {
    renderScreen(<EntrancePage onSignedUp={vi.fn()} />);
    const poster = getClosest(screen.getByRole('heading', { level: 1 }), 'div');
    const band = poster.children.item(0);
    const icons = poster.children.item(3);
    if (band === null || icons === null) throw new Error('the poster lost a part');
    const ems = { width: 667, height: 375, fontPixels: 1 };
    const bandEnd =
      measureClassLength(band, 'max-lg:landscape:top', ems) + measureClassLength(band, 'h', ems);
    expect(band.className).toContain('max-lg:landscape:origin-left');
    expect(bandEnd).toBeLessThanOrEqual(measureClassLength(icons, 'top', ems));
  });

  it('holds a goal refused offline', () => {
    renderScreen(<GoalInvitationPage isLockedAtOnce={false} onLeave={vi.fn()} />);
    const title = screen.getByRole('heading', { level: 2 });
    const field = screen.getByLabelText('Points');
    const form = getClosest(field, 'form');
    const figureFrame = 11;
    const secondButton = 8 + 48;
    const height = sum([
      measureAroundTheEntrance(form),
      TITLE_LEADING * measureClassLength(title, 'text', SAFARI),
      measureClassLength(title, 'mb', SAFARI),
      TEXT_LINE + NOTE_GAP + figureFrame + NOTE,
      TITLE_LEADING * measureClassLength(field, 'text', SAFARI),
      TEXT_LINE,
      2 * measureClassLength(form, 'gap', SAFARI),
      measureClassLength(screen.getByRole('button', { name: 'Valider' }), 'min-h', SAFARI),
      secondButton,
    ]);
    expect(height).toBeLessThanOrEqual(SAFARI.height);
  });

  it('holds a declaration with a photo and a failure over the install invitation', async () => {
    renderScreen(
      <DeclareSuccessForm
        choices={[{ id: 'run', title: TITLE, points: 100, isDone: false }]}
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
    const section = getClosest(button, 'section');
    const room = measureClassLength(section, 'min-h', INVITED);
    const bars = token('--bar-height', INVITED) + token('--install-height', INVITED);
    expect(room + bars).toBeLessThanOrEqual(SAFARI.height);

    const title = screen.getByRole('heading', { level: 2 });
    const band = getClosest(
      screen.getByText('100', { selector: '[aria-hidden]' }),
      '[class*="container-type"]',
    );
    const photo = getClosest(screen.getByRole('img', { name: 'Photo' }), 'div');
    const aroundTheTitle = 16;
    const checkbox = 48;
    const content = sum([
      aroundTheTitle,
      3 * TITLE_LEADING * measureClassLength(title, 'text', INVITED),
      measureClassLength(band, 'min-h', INVITED),
      2 * token('--panel-padding', INVITED),
      3 * token('--panel-gap', INVITED),
      measureClassLength(photo, 'min-h', INVITED),
      checkbox,
      TEXT_LINE,
      measureClassLength(button, 'min-h', INVITED),
    ]);
    expect(content).toBeLessThanOrEqual(room);
  });

  it('holds the refusal of a success with a photo, its two messages shown', () => {
    renderScreen(
      <ProofSheet
        success={{
          id: 's1',
          task: { id: 'run', title: TITLE },
          declaredBy: { memberId: 'm1', pseudo: 'Barbecue', photoVersion: null },
          declaredAt: '2027-01-17T10:00:00.000Z',
          points: 100,
          proof: 'visible',
          isProofAdminsOnly: false,
          isRefused: false,
        }}
        canRefuse
        isRefusing
        onRefuse={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const title = screen.getByRole('heading');
    const button = screen.getByRole('button', { name: 'Refuser' });
    const form = getClosest(button, 'form');
    const body = getClosest(form, '.pb-safe');
    const sheet = getClosest(title, '[class*="max-h-["]');
    const aroundTheTitle = 16;
    const height = sum([
      aroundTheTitle,
      3 * TITLE_LEADING * measureClassLength(title, 'text', SAFARI),
      measureClassLength(screen.getByRole('img', { name: /Barbecue/u }), 'min-h', SAFARI),
      2 * measureClassLength(body, 'gap', SAFARI),
      PORTRAIT,
      TWO_LINE_FIELD + NOTE + TEXT_LINE,
      2 * measureClassLength(form, 'gap', SAFARI),
      measureClassLength(button, 'min-h', SAFARI),
      measureCssLength(readUtilityValue('pb-safe', 'padding-bottom'), SAFARI),
    ]);
    expect(height).toBeLessThanOrEqual(measureClassLength(sheet, 'max-h', SAFARI));
  });

  it('holds the whole of Moi over the install invitation, a name of two lines included', () => {
    renderScreen(
      <OwnPoster
        member={{
          id: 'm1',
          pseudo: 'MAMMOUTH MOQUEUR',
          goalPoints: 500,
          isAdmin: true,
          photoVersion: null,
        }}
        phase="running"
      />,
    );
    const poster = screen.getByRole('banner');
    const name = screen.getByRole('heading', { level: 1 });
    const portraitClass = '[--portrait-size:';
    const [portrait = '9rem'] = [...poster.classList]
      .filter((className) => className.startsWith(portraitClass))
      .map((className) => className.slice(portraitClass.length, -1));
    const nameLeading = 1.1;
    const rowCount = 3;
    const rowBorder = 1;
    const height = sum([
      measureClassLength(poster, 'pt', INVITED),
      measureCssLength(portrait, INVITED),
      measureClassLength(poster, 'gap', INVITED),
      2 * nameLeading * measureClassLength(name, 'text', INVITED),
      measureClassLength(poster, 'pb', INVITED),
      TABS,
      rowCount * (token('--row-height', INVITED) + rowBorder),
      token('--install-height', INVITED),
      token('--bar-height', INVITED),
    ]);
    expect(height).toBeLessThanOrEqual(SAFARI.height);
  });

  it('keeps every shrunk button at 44 pixels and every shrunk label at 11', () => {
    renderScreen(
      <>
        <Button size="lg">Valider</Button>
        <Starburst label="objectif">500</Starburst>
        <Starburst size="poster" label="du 1er au 31">
          Janvier
        </Starburst>
        <SegmentedChoice
          variant="grid"
          legend="Limite"
          options={[{ value: 'once', label: 'Une fois' }]}
          value="once"
          onChange={vi.fn()}
        />
      </>,
    );
    const posterFont = measureCssLength(readUtilityValue('text-poster-phone', 'font-size'), SAFARI);
    const onPoster = { ...SAFARI, fontPixels: posterFont };
    expect(
      measureClassLength(screen.getByText('objectif'), 'text', INVITED),
    ).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    expect(
      measureClassLength(screen.getByText('du 1er au 31'), 'text', onPoster),
    ).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    expect(
      measureClassLength(screen.getByText('du 1er au 31'), 'text', { ...onPoster, height: 667 }),
    ).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    expect(
      measureClassLength(screen.getByText('Une fois'), 'min-h', SAFARI),
    ).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
    expect(
      measureClassLength(screen.getByRole('button', { name: 'Valider' }), 'min-h', SAFARI),
    ).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
  });

  it('keeps the label and the sign of a missing goal inside the badge', () => {
    renderScreen(<GoalStarburst goalPoints={null} phase="running" />);
    const sign = screen.getByRole('button').querySelector('.lucide-plus');
    if (sign === null) throw new Error('the badge holds no sign');
    const content =
      TITLE_LEADING * measureClassLength(screen.getByText('objectif'), 'text', INVITED) +
      measureClassLength(sign, 'size', INVITED);
    const roomInsideTheSpikes = 0.8 * token('--burst-size', INVITED);
    expect(content).toBeLessThanOrEqual(roomInsideTheSpikes);
  });
});
