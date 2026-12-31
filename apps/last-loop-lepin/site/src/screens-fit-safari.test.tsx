// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Screen, type ScreenWidth } from './components/atoms/Screen';
import { ShrinkingGap } from './components/atoms/ShrinkingGap';
import {
  CALENDAR_DAY_CLASS,
  CALENDAR_POPOVER_CLASS_BY_DENSITY,
} from './components/molecules/date-picker-styles';
import { HomeScreenHint } from './components/molecules/HomeScreenHint';
import { RefusalText } from './components/organisms/RefusalText';
import {
  buildRefusal,
  joinRefusal,
  selectSendReason,
} from './components/organisms/send-refusal.core';
import { BibKeypad } from './components/organisms/BibKeypad';
import { FinishRacePrompt } from './components/organisms/FinishRacePrompt';
import { RegistrationSettingsForm } from './components/organisms/RegistrationSettingsForm';
import { RunnerList } from './components/organisms/RunnerList';
import { OPENING_SHOTGUN_CHOICE } from './components/organisms/shotgun-card.core';
import { ShotgunForm } from './components/organisms/ShotgunForm';
import { SignInStep } from './components/organisms/SignInStep';
import { i18next } from './i18n/i18n';
import { ApiError } from './lib/api-error';
import type { EditionSettingsDto, RaceEditionDto, RankedRunnerDto } from './lib/race.types';

const tokens = readFileSync(path.join(import.meta.dirname, 'styles/tokens.css'), 'utf8');

const ROOT_FONT_PX = 16;
const SPACING_STEP_PX = 4;
const SAFARI_HEIGHT_PX = 540;
const REFERENCE_HEIGHT_PX = 667;
const TOUCH_TARGET_PX = 44;
const SMALLEST_TEXT_PX = 11;
const SCREEN_WIDTHS: readonly ScreenWidth[] = ['form', 'cards', 'full'];

const SOURCE_MODULES = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}']);
const SOURCES = Object.keys(SOURCE_MODULES).map(
  (file) => [file, readFileSync(path.join(import.meta.dirname, file), 'utf8')] as const,
);

function listShortClasses(source: string): readonly string[] {
  return [...source.matchAll(/(?<![\w-])short:[^\s'"`]+/g)].map(([className]) => className);
}

const SHORT_CLASSES = SOURCES.flatMap(([, source]) => listShortClasses(source));

const RUNNER: RankedRunnerDto = {
  runner: {
    editionSlug: 'lepin-2027',
    slug: 'alice',
    displayName: 'Maximilienne-Alexandrine de Montgolfier-Rochechouart',
    photoKey: null,
    photoUrl: null,
    bib: 1,
  },
  rank: 1,
  status: { kind: 'in-race', lastLoop: 1 },
  lastLoopDurationMs: 3_000_000,
  lastFinishedAt: null,
};

const SETTINGS: EditionSettingsDto = {
  editionSlug: 'lepin-2027',
  shotgunOpensAt: null,
  soloSeats: 20,
  relaySeats: 4,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  requiresLicenceOrPps: true,
  stations: [],
  organiserEmails: [],
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
};

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-06-12T04:00:00.000Z',
  endsAt: '2027-06-12T20:00:00.000Z',
  sunriseAt: '2027-06-12T03:45:00.000Z',
  sunsetAt: '2027-06-12T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

function readSteps(element: Element | null | undefined, pattern: RegExp): number {
  return Number(pattern.exec(element?.className ?? '')?.[1]);
}

function show(children: ReactNode): void {
  render(<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>);
}

// @FollowsBlueprint test-component-render
describe('screens-fit-safari', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(cleanup);

  it('1. tightens every page, and opens the steps to the home screen above the page', () => {
    for (const width of SCREEN_WIDTHS) {
      render(
        <Screen width={width} testId={width}>
          {width}
        </Screen>,
      );
      expect(screen.getByTestId(width).className).toMatch(/short:py-1(?!\S)/);
    }
    const onClose = vi.fn();
    render(
      <HomeScreenHint title="Alertes" steps={['Partager']} closeLabel="x" onClose={onClose} />,
    );
    expect(screen.getByRole('dialog', { name: 'Alertes' }).className).toContain('pinned inset-0');
  });

  it('1. shrinks the gaps of a page before anything else', () => {
    const { container } = render(<ShrinkingGap />);
    expect(container.firstElementChild?.className.split(' ')).toEqual(
      expect.arrayContaining(['min-h-0', 'basis-2', 'shrink-[999]']),
    );
    const pages = ['SignInPanel', 'ShotgunForm', 'RegistrationFormTabs', 'PaymentPage'];
    const users = SOURCES.filter(([, source]) => source.includes('<ShrinkingGap />')).map(
      ([file]) => path.basename(file, '.tsx'),
    );
    expect(users).toEqual(expect.arrayContaining(pages));
  });

  it('5. keeps the 8 pixels between the fields of the shotgun on a taller phone', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <Screen>
          <ShotgunForm
            editionSlug="lepin-2027"
            settings={{ ...SETTINGS, soloSeatsLeft: 20, relaySeatsLeft: 4 }}
            profile={null}
            waiverVersion="1"
            isOpen
            isSignedIn={false}
            card={null}
            choice={{ ...OPENING_SHOTGUN_CHOICE, kind: 'relay' }}
            onChoiceChange={vi.fn()}
            isLatestAction
            onAttempt={vi.fn()}
          />
        </Screen>
      </QueryClientProvider>,
    );
    const form = container.querySelector('form');
    const gaps = [...(form?.querySelectorAll('[aria-hidden="true"].min-h-0') ?? [])];
    const between = 2 * readSteps(form?.parentElement, /(?:^|\s)gap-(\d+)/);
    const basis = readSteps(form, /max-sm:\*:aria-hidden:basis-(\d+)/);
    const pulled = readSteps(gaps[0], /-mt-(\d+)/) + readSteps(gaps[0], /-mb-(\d+)/);
    expect(gaps.length).toBeGreaterThan(3);
    expect(gaps.every((gap) => gap.parentElement === form)).toBe(true);
    expect((between + basis - pulled) * SPACING_STEP_PX).toBe(8);
  });

  it('1. tightens a taller phone too while a refusal adds its messages', async () => {
    show(
      <RegistrationSettingsForm
        settings={SETTINGS}
        locale="fr"
        signedInEmail="a@b.fr"
        onFailureChange={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Paiement' }));
    const price = screen.getByLabelText('Prix du dossard (€)');
    const readTightness = () => price.closest('[data-tight]')?.getAttribute('data-tight');
    expect(readTightness()).toBe('false');
    await userEvent.type(price, 'x');
    expect(readTightness()).toBe('true');
    const payment = SOURCES.find(([file]) => file.endsWith('/PaymentPage.tsx'))?.[1];
    expect(payment).toContain('data-tight={hasRefusedTransfer}');
  });

  it('1. keeps the labels of the payment settings clear of the focus ring, a refusal included', async () => {
    show(
      <RegistrationSettingsForm
        settings={SETTINGS}
        locale="fr"
        signedInEmail="a@b.fr"
        onFailureChange={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Paiement' }));
    const readPairs = () =>
      ['Prix relais (€)', 'Identifiant Wero'].map(
        (label) => screen.getByLabelText(label).parentElement?.parentElement?.className,
      );
    const clear = expect.stringContaining('short:not-sideways:[&>div]:gap-0.5');
    await userEvent.type(screen.getByLabelText('Prix du dossard (€)'), 'x');
    expect(readPairs()).toEqual([clear, clear]);
    await userEvent.type(screen.getByLabelText('Lien du groupe WhatsApp'), 'x');
    expect(readPairs()).not.toContainEqual(clear);
    const clearWhenTaller = expect.stringContaining(
      'short:[@media(height>=36rem)]:[&>div]:gap-0.5',
    );
    expect(readPairs()).toEqual([clearWhenTaller, clearWhenTaller]);
  });

  it('1. puts the address and the password of an account in one row under the way back', async () => {
    show(<SignInStep onBack={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    const row = screen.getByLabelText('Adresse e-mail').parentElement?.parentElement;
    expect(row?.contains(screen.getByLabelText('Mot de passe'))).toBe(true);
    expect(row?.closest('[data-under-back]')).not.toBeNull();
    expect(row?.className).toContain('short:in-data-under-back:grid-cols-[3fr_2fr]');
  });

  it('2. tightens the rows of the runners, and what stands above them', () => {
    show(
      <RunnerList
        editionSlug="lepin-2027"
        ranked={[RUNNER]}
        relayRanked={[]}
        progressBySlug={new Map()}
        loopDistanceMetres={5_800}
        follow={null}
        isRaceOver={false}
      />,
    );
    const name = screen.getByText(RUNNER.runner.displayName);
    expect(name.closest('a')?.className).toContain('short:py-0.5');
    expect(name.className).toContain('short:text-[14px]');
    expect(name.closest('section')?.className).toContain('short:gap-0.5');
  });

  it('3. hides, cuts and shortens nothing in a short window', () => {
    const removing = SHORT_CLASSES.filter((className) =>
      /^short:(?!\S*aria-hidden:hidden)(?:\S+:)?(?:hidden|invisible|sr-only|collapse|opacity-|overflow-|truncate|line-clamp|max-h-(?!none)|text-ellipsis|scale-)/.test(
        className,
      ),
    );
    expect(SHORT_CLASSES.length).toBeGreaterThan(50);
    expect(removing).toEqual([]);
  });

  it('2. keeps the card of an edition short enough for one whole card', () => {
    const card = SOURCES.find(([file]) => file.endsWith('/ArchivedEditionCard.tsx'))?.[1] ?? '';
    for (const className of ['snug:type-32', 'snug:gap-0', 'snug:-space-y-0.5']) {
      expect(card).toContain(className);
    }
    expect(tokens).toContain('@custom-variant snug (@media (height < 50rem) and (width < 64rem))');
  });

  it('3. shows every week of the calendar, at the foot of the window', () => {
    const { normal, compact } = CALENDAR_POPOVER_CLASS_BY_DENSITY;
    expect(normal.split(' ')).toEqual(
      expect.arrayContaining(['foot:pinned!', 'foot:bottom-2!', 'max-h-none!']),
    );
    expect(compact.split(' ')).toEqual(
      expect.arrayContaining(['low:pinned!', 'low:bottom-2!', 'max-h-none!']),
    );
    expect(listShortClasses(CALENDAR_DAY_CLASS)).toEqual([]);
  });

  it('4. keeps the keys at a finger and the texts at 11 pixels', () => {
    const texts = [...SOURCES.map(([, source]) => source), tokens].flatMap((source) =>
      [...source.matchAll(/(?:text-\[|font-size: )(\d+)px/g)].map(([, size]) => Number(size)),
    );
    expect(texts.length).toBeGreaterThan(50);
    expect(Math.min(...texts)).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    const targets = SOURCES.flatMap(([, source]) => [
      ...source.matchAll(/<(?:button|a|input|Button|ActionLink|ButtonLink)\s(?:[^>]|=>)*?>/g),
    ]).flatMap(([tag]) => listShortClasses(tag));
    const smaller = targets.filter((className) => {
      const step = /^short:(?:min-)?[hw]-(\d+(?:\.\d+)?)$/.exec(className)?.[1];
      return step !== undefined && Number(step) * SPACING_STEP_PX < TOUCH_TARGET_PX;
    });
    expect(smaller).toEqual([]);
    show(
      <BibKeypad
        isTight={false}
        tiles={[]}
        place={{ editionSlug: EDITION.slug, stationId: null }}

        onPunch={vi.fn()}
        lastMark={null}
      />,
    );
    expect(screen.getByRole('button', { name: 'Chiffre 1' }).className).toContain('min-h-11');
    expect(screen.getByRole('button', { name: 'Pointer' }).className).toContain('min-h-12');
  });

  it('3. draws the four edges of the finish prompt', () => {
    show(<FinishRacePrompt edition={EDITION} totalRunners={4} onFailureChange={vi.fn()} />);
    const box = screen.getByRole('button', { name: 'Terminer la course' }).parentElement
      ?.parentElement;
    expect(box?.className.split(' ')).toContain('border-2');
    expect(box?.className).not.toMatch(/:border/);
  });

  it('5. applies only under the height of the smallest iPhone, on a phone', () => {
    const [, height, width] =
      /@custom-variant short \{\s*@media \(height < ([\d.]+)rem\) and \(width < ([\d.]+)rem\) \{/.exec(
        tokens,
      ) ?? [];
    expect(Number(height) * ROOT_FONT_PX).toBe(REFERENCE_HEIGHT_PX);
    expect(Number(height) * ROOT_FONT_PX).toBeGreaterThan(SAFARI_HEIGHT_PX);
    expect(Number(width) * ROOT_FONT_PX).toBe(1_024);
    expect(tokens).toMatch(
      /height >= 41\.6875rem\)[^{]*\{\s*&:where\(\[data-tight='true'\], \[data-tight='true'\] \*/,
    );
  });

  it('7. scrolls the page under a floor on the smallest phone and on a phone held sideways', () => {
    const app = SOURCES.find(([name]) => name === './App.tsx')?.[1];
    expect(app).toMatch(/h-svh min-h-\[540px\][^"]*max-\[374px\]:min-h-\[770px\]/);
    expect(CALENDAR_DAY_CLASS).toContain('sideways:h-9');
    expect(tokens).toContain('scroll-padding-bottom: 68px');
    expect(tokens).toContain('@custom-variant sideways (@media (height < 30rem))');
  });

  it('7. keeps the title and the close button of a sheet taller than the window in reach', () => {
    show(
      <HomeScreenHint title="Titre" steps={['Une étape']} closeLabel="Fermer" onClose={vi.fn()} />,
    );
    const alignments = screen
      .getByRole('dialog', { name: 'Titre' })
      .className.split(' ')
      .filter((className) => /(^|:)items-/.test(className));
    expect(alignments).toEqual(['items-end-safe', 'sm:items-center-safe']);
  });
});

describe('a failure naming a long runner', () => {
  it.each([
    [40, false],
    [120, true],
  ])(
    'writes a name of %i characters whole, smaller past forty and on a short phone',
    (length, isSmaller) => {
      const name = 'W'.repeat(length);
      const refusal = joinRefusal(
        null,
        buildRefusal(new ApiError(409, null), { fact: 'punch:w', name }, selectSendReason),
      );
      cleanup();
      show(<RefusalText failure={refusal} />);
      const alert = screen.getByRole('alert');
      expect(alert.textContent).toContain(name);
      expect(alert.classList.contains('leading-tight!')).toBe(isSmaller);
      expect(alert.className).toMatch(/(^| )(short:)?leading-tight!/);
    },
  );
});
