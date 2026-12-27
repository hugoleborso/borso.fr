// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { sendFileToPresignedUrl } from '../../lib/object-upload.adapter';
import { renderPdfPosterAsPng } from '../../lib/pdf-poster.adapter';
import { POSTER_MAX_BYTES } from '../../routes/concerts/concert-public-page.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { stubBand } from '../../lib/band/band-start.test-utils';
import { ConcertPublicPagePanel } from './ConcertPublicPagePanel';

vi.mock('../../lib/pdf-poster.adapter', () => ({ renderPdfPosterAsPng: vi.fn() }));
vi.mock('../../lib/object-upload.adapter', () => ({
  sendFileToPresignedUrl: vi.fn(async () => ({ kind: 'sent' })),
}));

const A_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';
const ANNOUNCEMENT = {
  sessionId: A_CONCERT,
  message: 'Free entry',
  posterS3Key: 'poster/concert/seen.png',
  posterUrl: '/api/concert-registrations/concerts/gig/poster?file=1.png',
  prizeLabel: '3 beers',
  prizeIcon: 'beer',
};

const API_ON_ANOTHER_HOST = vi.hoisted(() => {
  const host = 'https://api.example.test';
  vi.stubEnv('VITE_API_BASE', host);
  return host;
});
const NEW_POSTER_URL = '/api/concert-registrations/concerts/gig/poster?file=2.png';
const UPLOAD_URL = 'https://uploads.example/poster-put';
const POSTER_S3_KEY = 'concert-posters/poster.png';

const activeStubs: FetchStub[] = [];

function renderPanel(isSaveRefused = false): FetchStub {
  const lists = { '/api/concert-registrations/announcements': { announcements: [ANNOUNCEMENT] } };
  const fetchStub = stubBand(lists, async (request) => {
    if (request.url.includes('/poster-upload')) {
      return jsonResponse({ uploadUrl: UPLOAD_URL, s3Key: POSTER_S3_KEY });
    }
    if (isSaveRefused) return jsonResponse({ error: 'refused' }, 400);
    const isRemoval = (await request.clone().text()).includes('"posterS3Key":null');
    return jsonResponse({ ...ANNOUNCEMENT, posterUrl: isRemoval ? null : NEW_POSTER_URL });
  });
  activeStubs.push(fetchStub);
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <ConcertPublicPagePanel sessionId={A_CONCERT} />
    </BandProvider>,
  );
  return fetchStub;
}

async function readBody(call: Request): Promise<unknown> {
  const body: unknown = await call.clone().json();
  return body;
}

async function sentPatches(fetchStub: FetchStub): Promise<unknown[]> {
  const patches = fetchStub.calls.filter((call) => call.method === 'PATCH');
  return await Promise.all(patches.map(readBody));
}

function openPrizeAndMessage(): void {
  fireEvent.click(screen.getByRole('radio', { name: 'Prize and message' }));
}

// @FollowsBlueprint test-component-render
describe('the public page tab of a concert', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('leaves the sign-ups to their own tab', async () => {
    renderPanel();
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Draw 3 winners' })).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('shows the poster or the prize and message, never both, and keeps what was typed', async () => {
    renderPanel();
    const remove = await screen.findByRole('button', { name: 'Remove' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    openPrizeAndMessage();
    expect(remove.closest('[hidden]')).not.toBeNull();
    fireEvent.change(screen.getByLabelText('Prize to win'), { target: { value: 'A beer' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Poster' }));
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    openPrizeAndMessage();
    expect(screen.getByLabelText('Prize to win')).toHaveProperty('value', 'A beer');
  });

  it('links to the public page beside the poster only', async () => {
    renderPanel();
    expect((await screen.findByRole('link', { name: 'Open the page' })).getAttribute('href')).toBe(
      '/',
    );
    openPrizeAndMessage();
    expect(screen.queryByRole('link', { name: 'Open the page' })).toBeNull();
  });

  it('opens the visitor QR code from the top of the tab', async () => {
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Visitor QR code' }));
    expect(screen.getByRole('dialog', { name: 'Visitor QR code' })).toBeTruthy();
  });

  it('saves the prize with the icon picked, and clears a blank message', async () => {
    const fetchStub = renderPanel();
    const label = await screen.findByLabelText('Prize to win');
    openPrizeAndMessage();
    fireEvent.change(label, { target: { value: ' 2 tickets ' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Ticket' }));
    fireEvent.change(screen.getByLabelText('Public message'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect(await sentPatches(fetchStub)).toEqual([
        {
          message: null,
          prizeLabel: '2 tickets',
          prizeIcon: 'ticket',
          seen: { message: 'Free entry', prizeLabel: '3 beers', prizeIcon: 'beer' },
        },
      ]);
    });
  });

  it('clears a blank prize label', async () => {
    const fetchStub = renderPanel();
    fireEvent.change(await screen.findByLabelText('Prize to win'), { target: { value: '   ' } });
    openPrizeAndMessage();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect(await sentPatches(fetchStub)).toEqual([expect.objectContaining({ prizeLabel: null })]);
    });
  });

  it('refuses a poster drawn from a PDF past the size limit, and uploads nothing', async () => {
    const tooLarge = new File([new Uint8Array(POSTER_MAX_BYTES + 1)], 'poster.png', {
      type: 'image/png',
    });
    vi.mocked(renderPdfPosterAsPng).mockResolvedValueOnce(tooLarge);
    const pdf = new File(['%PDF'], 'affiche.pdf', { type: 'application/pdf' });
    const fetchStub = renderPanel();
    await screen.findByRole('button', { name: 'Remove' });
    const picker = document.body.querySelector('input[type="file"]');
    if (picker === null) throw new Error('the poster file picker is missing');

    fireEvent.change(picker, { target: { files: [pdf] } });

    expect(await screen.findByText('The poster is larger than 10 MB.')).toBeTruthy();
    expect(fetchStub.calls.some((call) => call.url.includes('/poster-upload'))).toBe(false);
    expect(await sentPatches(fetchStub)).toEqual([]);
  });

  it('draws a PDF poster to a PNG, then uploads that PNG and saves its key', async () => {
    const drawnPoster = new File(['png'], 'poster.png', { type: 'image/png' });
    vi.mocked(renderPdfPosterAsPng).mockResolvedValueOnce(drawnPoster);
    const pdf = new File(['%PDF'], 'affiche.pdf', { type: 'application/pdf' });
    const fetchStub = renderPanel();
    await screen.findByRole('button', { name: 'Remove' });
    const picker = document.body.querySelector('input[type="file"]');
    if (picker === null) throw new Error('the poster file picker is missing');

    fireEvent.change(picker, { target: { files: [pdf] } });

    await waitFor(async () => {
      expect(await sentPatches(fetchStub)).toEqual([
        { posterS3Key: POSTER_S3_KEY, seen: { posterS3Key: ANNOUNCEMENT.posterS3Key } },
      ]);
    });
    expect(renderPdfPosterAsPng).toHaveBeenCalledWith(pdf);
    const minted = fetchStub.calls.find((call) => call.url.includes('/poster-upload'));
    expect(minted === undefined ? null : await readBody(minted)).toEqual({
      contentType: 'image/png',
      byteSize: drawnPoster.size,
    });
    expect(sendFileToPresignedUrl).toHaveBeenCalledWith(UPLOAD_URL, drawnPoster);
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Current poster' }).getAttribute('src')).toBe(
        `${API_ON_ANOTHER_HOST}${NEW_POSTER_URL}`,
      ),
    );
  });

  it('removes the poster only once confirmed', async () => {
    const fetchStub = renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(screen.getByText(/Remove this concert's poster\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(fetchStub.calls.some((call) => call.method === 'PATCH')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove the poster' }),
    );
    await waitFor(async () => {
      expect(await sentPatches(fetchStub)).toEqual([
        { posterS3Key: null, seen: { posterS3Key: ANNOUNCEMENT.posterS3Key } },
      ]);
    });
    expect(await screen.findByText('Add a poster')).toBeTruthy();
  });

  it('says that a poster needs the network when its upload is cut', async () => {
    vi.mocked(sendFileToPresignedUrl).mockResolvedValueOnce({ kind: 'unreachable' });
    const fetchStub = renderPanel();
    await screen.findByRole('button', { name: 'Remove' });
    const picker = document.body.querySelector('input[type="file"]');
    if (picker === null) throw new Error('the poster file picker is missing');
    const poster = new File(['png'], 'poster.png', { type: 'image/png' });

    fireEvent.change(picker, { target: { files: [poster] } });

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This needs the network. Check the connection, then try again.',
    );
    expect(await sentPatches(fetchStub)).toEqual([]);
  });

  it('gives the message the height that is left, and scrolls it inside its field', async () => {
    renderPanel();
    await screen.findByRole('button', { name: 'Remove' });
    openPrizeAndMessage();
    const message = document.querySelector('textarea');
    expect(message?.classList.contains('flex-auto')).toBe(true);
    expect(message?.classList.contains('min-h-11')).toBe(true);
    expect(message?.classList.contains('overflow-hidden')).toBe(false);
    expect(message?.closest('form')?.classList.contains('min-h-0')).toBe(true);
  });

  it('tightens the prize and message on a short screen, so Save stands inside its card', async () => {
    renderPanel();
    await screen.findByRole('button', { name: 'Remove' });
    openPrizeAndMessage();
    const form = screen.getByRole('button', { name: 'Save' }).closest('form');
    expect(form?.classList.contains('[@media(height<45rem)]:gap-1')).toBe(true);
    expect(form?.closest('[class*="[@media(height<45rem)]:py-2"]')).not.toBeNull();
  });

  it('says a refused save once, in the notice, so the message takes no line from the card', async () => {
    renderPanel(true);
    await screen.findByRole('button', { name: 'Remove' });
    openPrizeAndMessage();
    fireEvent.change(screen.getByLabelText('Prize to win'), { target: { value: 'A hat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const failure = await screen.findByRole('alert');
    expect(failure.closest('[data-failure-notice]')).not.toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });
});
