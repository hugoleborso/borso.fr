// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { MasteryMatrix, type MasteryMatrixInstrument } from './MasteryMatrix';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const MEMBERS = [
  { id: 'member-ada', firstName: 'Ada', color: '#c0392b' },
  { id: 'member-bo', firstName: 'Bo', color: '#2d5fa0' },
];
const INSTRUMENTS: readonly MasteryMatrixInstrument[] = [
  { id: 'instrument-bass', name: 'Bass', icon: 'bass' },
  { id: 'instrument-drums', name: 'Drums', icon: 'drum' },
  { id: 'instrument-kazoo', name: 'Kazoo', icon: 'music' },
];
const DEFAULTS = [
  { memberId: 'member-ada', instrumentId: 'instrument-bass', score: 4 },
  { memberId: 'member-ada', instrumentId: 'instrument-drums', score: 2 },
  { memberId: 'member-bo', instrumentId: 'instrument-bass', score: 1 },
];

function renderMatrix(): void {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MasteryMatrix members={MEMBERS} instruments={INSTRUMENTS} outcome="read" />
    </BandProvider>,
  );
}

function present<TElement extends HTMLElement>(element: TElement | null | undefined): TElement {
  if (element === null || element === undefined) throw new Error('element not rendered');
  return element;
}

// @FollowsBlueprint test-component-render
describe('MasteryMatrix', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ defaults: DEFAULTS })));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('puts one member per column, headed by their avatar alone in their stored colour', async () => {
    renderMatrix();
    const headers = await screen.findAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(['', 'A', 'B']);
    const adaAvatar = within(present(headers[1])).getByRole('img', { name: 'Ada' });
    expect(adaAvatar.style.backgroundColor).toBe('rgb(192, 57, 43)');
  });

  it('puts one instrument per row, with its average, and one score field per member', async () => {
    renderMatrix();
    await waitFor(() => expect(screen.getByLabelText('Ada Bass')).toHaveProperty('value', '4'));
    const bassRow = screen.getByRole('rowheader', { name: /Bass/ }).closest('tr');
    expect(bassRow?.textContent).toContain('2.5');
    expect(within(present(bassRow)).getAllByRole('textbox')).toHaveLength(MEMBERS.length);
  });

  it('heads each row with the instrument glyph, and writes the name only beside the generic one', async () => {
    renderMatrix();
    const bass = await screen.findByRole('img', { name: 'Bass' });
    expect(bass.textContent).toBe('');
    expect(bass.getAttribute('title')).toBe('Bass');
    expect(screen.getByRole('img', { name: 'Kazoo' }).textContent).toBe('Kazoo');
  });

  it('shares the width of the phone between the members, so no column leaves the frame', async () => {
    renderMatrix();
    const table = await screen.findByRole('table');
    expect(table.classList.contains('table-fixed')).toBe(true);
    expect(table.closest('[class*="overflow-x"]')).toBeNull();
    for (const score of screen.getAllByRole('textbox')) {
      expect(score.classList.contains('w-full')).toBe(true);
      expect(score.classList.contains('max-w-11')).toBe(true);
    }
  });

  it('closes on each member average in the footer', async () => {
    renderMatrix();
    await waitFor(() => expect(screen.getByLabelText('Ada Bass')).toHaveProperty('value', '4'));
    const footer = screen.getByRole('rowheader', { name: 'Avg' }).closest('tr');
    expect(
      within(present(footer))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['3.0', '1.0']);
  });

  it('carries its title and the table, with no explanation between them', async () => {
    renderMatrix();
    await screen.findByRole('table');
    const matrix = screen.getByTestId('mastery-matrix');
    expect(matrix.querySelector('p')).toBe(null);
  });

  it('says a refused score in a sentence', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'GET'
          ? jsonResponse({ defaults: DEFAULTS })
          : jsonResponse({ error: 'refused' }, 400),
      ),
    );
    renderMatrix();
    await waitFor(() => expect(screen.getByLabelText('Ada Bass')).toHaveProperty('value', '4'));
    const score = screen.getByLabelText('Ada Bass');
    fireEvent.change(score, { target: { value: '3' } });
    fireEvent.blur(score);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Mastery',
    );
  });
});
