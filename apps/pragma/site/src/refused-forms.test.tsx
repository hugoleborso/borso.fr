// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import { outbox } from './lib/api.client';
import { buildBody, listKeptRoutes } from '../../test/kept-routes-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import {
  forgetSessionMember,
  rememberSessionMarker,
  rememberSessionMember,
} from './lib/session-marker.adapter';
import { listTypedTexts } from './lib/typed-texts.core';
import { BandProvider } from './lib/band/band-provider.test-utils';
import { whenBandStarted } from './lib/band/band-start.test-utils';
import { ADA, readBody } from './one-missing-read.test-utils';

interface Form {
  readonly address: string;
  readonly open?: readonly string[];
}

const SONG = '33333333-1111-4111-8111-000000000001';
const CONCERT = '44444444-1111-4111-8111-000000000001';
const PRACTICE = '44444444-1111-4111-8111-000000000002';
const SETLIST = '55555555-1111-4111-8111-000000000001';
const SKETCH = '66666666-1111-4111-8111-000000000001';
const FORMS: readonly Form[] = [
  { address: '/catalog/new' },
  { address: '/catalog/add' },
  { address: `/catalog/${SONG}/edit` },
  { address: '/sessions', open: ['Concert'] },
  { address: `/sessions/${CONCERT}`, open: ['Edit'] },
  { address: `/sessions/${CONCERT}?view=public` },
  { address: `/sessions/${PRACTICE}/practice`, open: ['Note'] },
  { address: `/sessions/${PRACTICE}/practice`, open: ['· Bo'] },
  { address: `/sessions/${CONCERT}/gear`, open: ['Show Bass amp', 'Edit'] },
  { address: `/sessions/${CONCERT}/gear`, open: ['Add an item'] },
  { address: '/setlists', open: ['New setlist'] },
  { address: `/setlists/${SETLIST}`, open: ['More actions', 'Rename'] },
  { address: `/setlists/${SETLIST}`, open: ['Coltrane'] },
  { address: `/setlists/${SETLIST}` },
  { address: `/setlists/${SETLIST}`, open: ['Edit the transition note'] },
  { address: '/bars', open: ['Outreach message'] },
  { address: '/bars', open: ['New bar', 'Type the name'] },
  { address: '/bars', open: ['Le Zinc lead'] },
  { address: '/improvements', open: ['Dark mode'] },
  { address: '/improvements', open: ['New improvement'] },
  { address: '/band?view=links', open: ['Add a link'] },
  { address: '/tasks', open: ['Buy strings'] },
  { address: '/tasks', open: ['New task'] },
  { address: '/compos', open: ['New composition'] },
  { address: `/compos/${SKETCH}/sketch`, open: ['Rename'] },
  { address: `/compos/${SKETCH}/sketch`, open: ['Rename Guitar'] },
  { address: `/compos/${SKETCH}/sketch`, open: ['Add a lane'] },
  { address: '/inspirations', open: ['New inspiration'] },
  { address: '/inspirations', open: ['Edit Call Me Maybe'] },
  { address: '/members', open: ['Ada'] },
  { address: '/members', open: ['New member'] },
  { address: '/instruments', open: ['Bass'] },
  { address: '/instruments', open: ['Add an instrument'] },
  { address: '/account' },
];
const WHY_NOT_WALKED: Readonly<Record<string, string>> = {
  'PATCH /api/me/passkeys/:passkeyId': 'its sheet opens only after a phone creates a passkey',
  'POST /api/setlists/:id/entries': 'puts back a removed song, with nothing to type',
  'POST /api/setlists/:id/breaks': 'adds a break with no label yet',
  'PATCH /api/takes/:id/comments/:commentId': 'no screen edits a comment',
};

const TYPED_BY_KIND: Readonly<Record<string, (index: number) => string>> = {
  email: (index) => `word${index}@x.org`,
  tel: (index) => `06123456${index}`,
  text: (index) => `Word${index}`,
  textarea: (index) => `Word${index}`,
  url: () => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=0',
};
const PAUSE_BEFORE_A_NOTE_LEAVES_MS = 650;

class SilentObserver {
  readonly observe = (): void => undefined;
  readonly unobserve = (): void => undefined;
  readonly disconnect = (): void => undefined;
}

function readTopSheet(): Element | undefined {
  return [...document.querySelectorAll('[data-sheet]')].at(-1);
}

function readScope(): Element {
  return readTopSheet() ?? document.body;
}

function readTextFields(): readonly (HTMLInputElement | HTMLTextAreaElement)[] {
  return [
    ...readScope().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
  ].filter(({ type, inputMode }) => type in TYPED_BY_KIND && inputMode !== 'numeric');
}

function kindOf({ type, inputMode }: HTMLInputElement | HTMLTextAreaElement): string {
  return inputMode in TYPED_BY_KIND ? inputMode : type;
}

function readNotice(): string {
  const unfold = [...document.querySelectorAll('[data-failure-notice] button')].find(
    (button) => button.textContent === 'Show' && button.getAttribute('aria-expanded') === 'false',
  );
  if (unfold !== undefined) fireEvent.click(unfold);
  return document.querySelector('[data-failure-notice]')?.textContent ?? '';
}

function press(name: string): void {
  const controls = [...readScope().querySelectorAll<HTMLElement>('button, [role=menuitem]')];
  const nameOf = (control: HTMLElement): string => control.ariaLabel ?? control.textContent;
  const control =
    controls.find((one) => nameOf(one) === name) ??
    controls.find((one) => nameOf(one).includes(name) && !nameOf(one).startsWith('Delete'));
  if (control === undefined) throw new Error(`${name} is not among ${controls.map(nameOf).join()}`);
  fireEvent.click(control);
}

async function wait(milliseconds: number): Promise<void> {
  await act(() => new Promise((resolve) => setTimeout(resolve, milliseconds)));
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 8; turn += 1) await wait(2);
}

function wordsOf(body: string): readonly string[] {
  return listTypedTexts(JSON.parse(body)).filter((text) => /word\d|06123456\d|dQw4/i.test(text));
}

// @FollowsBlueprint test-component-render
describe('a form whose change the server refuses', () => {
  let stub: FetchStub | null = null;
  const refusedRoutes = new Set<string>();
  const typedInDuringCreation = new Set<string>();

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    vi.stubGlobal('IntersectionObserver', SilentObserver);
    vi.stubGlobal('ResizeObserver', SilentObserver);
    rememberSessionMarker();
    rememberSessionMember(ADA);
  });

  afterEach(async () => {
    cleanup();
    await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
    forgetSessionMember();
    stub?.restore();
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });

  it.each(FORMS.flatMap((form) => [400, 404].map((status) => ({ status, open: [], ...form }))))(
    'keeps every word of $address $open after a $status, open then closed',
    async ({ address, open, status }) => {
      const words = new Set<string>();
      stub = stubFetch(async (request) => {
        const { pathname } = new URL(request.url);
        if (request.method === 'GET') return jsonResponse(readBody(pathname) ?? {});
        const typed = wordsOf(await request.text());
        for (const word of typed) words.add(word);
        const isTypable = readTextFields().some((field) => field.closest('[inert]') === null);
        if (request.method === 'POST' && isTypable && typed.length > 0)
          typedInDuringCreation.add(pathname);
        if (typed.length > 0) refusedRoutes.add(`${request.method} ${pathname}`);
        return jsonResponse({ error: 'not-found' }, status);
      });
      history.replaceState(null, '', address);
      render(
        <BandProvider isSendingChanges client={createIsolatedQueryClient()} memberId={ADA}>
          <App />
        </BandProvider>,
      );
      await whenBandStarted();
      await settle();
      for (const name of open) {
        press(name);
        await settle();
      }
      for (const [index, field] of readTextFields().entries()) {
        fireEvent.change(field, { target: { value: TYPED_BY_KIND[kindOf(field)]?.(index) } });
        fireEvent.blur(field);
      }
      const submit = readScope().querySelector<HTMLElement>('button[type=submit]');
      const buttons = [...readScope().querySelectorAll('button')];
      const saving =
        submit ?? buttons.find(({ textContent }) => /^(Save|Add a song)/.test(textContent));
      if (saving !== undefined) fireEvent.click(saving);
      await settle();
      await wait(PAUSE_BEFORE_A_NOTE_LEAVES_MS);
      await settle();

      expect(words.size).toBeGreaterThan(0);
      const fields = readTextFields().map(({ value }) => value);
      const shown = [readNotice(), ...fields].join('\n');
      expect([...words].filter((word) => !shown.includes(word))).toEqual([]);

      const close = readTopSheet()?.querySelector('[data-sheet-close]');
      if (close !== undefined && close !== null) fireEvent.click(close);
      await settle();
      const said = readNotice();
      expect([...words].filter((word) => !said.includes(word))).toEqual([]);
    },
  );

  it('takes no text a creation on its way would lose, except the next comment of a take', () => {
    expect([...typedInDuringCreation].map((route) => route.split('/').at(-1))).toEqual([
      'comments',
    ]);
  });

  it('is walked above for every kept route that carries a text', async () => {
    const carrying = (await listKeptRoutes()).filter(({ fields }) =>
      fields.some(({ path }) => listTypedTexts(buildBody(path, 'word')).length > 0),
    );
    const unwalked = carrying.filter(({ method, path }) => {
      const address = new RegExp(`^${method} ${path.replaceAll(/:\w+/g, '[^/]+')}$`);
      return ![...refusedRoutes].some((route) => address.test(route));
    });
    expect(unwalked.map(({ method, path }) => `${method} ${path}`)).toEqual(
      Object.keys(WHY_NOT_WALKED),
    );
  });
});
