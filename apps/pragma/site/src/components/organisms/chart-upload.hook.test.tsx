// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { hasSentFileToPresignedUrl } from '../../lib/object-upload.adapter';
import { NetworkDropError } from '../../lib/read-batch.core';
import { FILE_DROP_MAX_BYTES, FILE_DROP_MAX_MEBIBYTES } from '../molecules/file-drop.utils';
import { type ChartUploadResult, useChartUpload } from './chart-upload.hook';

vi.mock('../../lib/object-upload.adapter', () => ({ hasSentFileToPresignedUrl: vi.fn() }));

const UPLOAD_URL = 'http://storage.test/chart.png';
const OBJECT_KEY = 'chart/song-1/chart.png';
const PHOTO = new File(['photo'], 'chart.png', { type: 'image/png' });
const UPLOAD_FAILED = 'Upload failed. Please try again.';

const NEEDS_NETWORK = 'This needs the network. Check the connection, then try again.';

const activeStubs: FetchStub[] = [];

function answerUpload(signStatus: number, hasStorageAccepted: boolean): FetchStub {
  vi.mocked(hasSentFileToPresignedUrl).mockResolvedValue(hasStorageAccepted);
  const stub = stubFetch(() =>
    Promise.resolve(jsonResponse({ uploadUrl: UPLOAD_URL, objectKey: OBJECT_KEY }, signStatus)),
  );
  activeStubs.push(stub);
  return stub;
}

function openUpload(songId?: string) {
  const queryClient = createIsolatedQueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(({ song }) => useChartUpload(song), {
    wrapper,
    initialProps: { song: songId },
  });
}

function renderUpload(songId?: string) {
  return openUpload(songId).result;
}

async function neverAnswers(): Promise<Response> {
  return await new Promise(() => undefined);
}

async function uploadFile(
  chartUpload: ReturnType<typeof renderUpload>,
  file: File,
): Promise<ChartUploadResult | null> {
  return await act(async () => await chartUpload.current.upload(file));
}

// @FollowsBlueprint test-query-hook
describe('useChartUpload', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it.each([
    ['for a song', 'song-1', { contentType: 'image/png', contentLength: 5, songId: 'song-1' }],
    ['before the song exists', undefined, { contentType: 'image/png', contentLength: 5 }],
  ])('has the file signed %s, sends it and answers where it landed', async (_, songId, signed) => {
    const server = answerUpload(200, true);
    const chartUpload = renderUpload(songId);
    expect(await uploadFile(chartUpload, PHOTO)).toEqual({ kind: 'image', objectKey: OBJECT_KEY });
    expect(await server.calls[0]?.json()).toEqual(signed);
    expect(hasSentFileToPresignedUrl).toHaveBeenCalledExactlyOnceWith(UPLOAD_URL, PHOTO);
    expect(chartUpload.current).toMatchObject({ failure: null, isBusy: false });
  });

  it.each([
    ['the server refuses to sign it', 400, true],
    ['the storage refuses it', 200, false],
  ])(
    'says in a sentence that the upload failed when %s',
    async (_, signStatus, hasStorageAccepted) => {
      answerUpload(signStatus, hasStorageAccepted);
      const chartUpload = renderUpload();
      expect(await uploadFile(chartUpload, PHOTO)).toBeNull();
      expect(chartUpload.current.failure?.message).toBe(UPLOAD_FAILED);

      act(() => chartUpload.current.clearFailure());
      expect(chartUpload.current.failure).toBeNull();
    },
  );

  it('is busy with the file of its own song, never with that of the song left', async () => {
    activeStubs.push(stubFetch(neverAnswers));
    const { result, rerender } = openUpload('song-1');
    act(() => void result.current.upload(PHOTO));
    await waitFor(() => expect(result.current.isBusy).toBe(true));

    rerender({ song: 'song-2' });
    expect(result.current.isBusy).toBe(false);
  });

  it('says it needs the network when the signing is cut', async () => {
    activeStubs.push(stubFetch(() => Promise.reject(new TypeError('Failed to fetch'))));
    const chartUpload = renderUpload();
    expect(await uploadFile(chartUpload, PHOTO)).toBeNull();
    expect(chartUpload.current.failure?.message).toBe(NEEDS_NETWORK);
  });

  it('says it needs the network when the transfer is cut', async () => {
    answerUpload(200, true);
    vi.mocked(hasSentFileToPresignedUrl).mockRejectedValueOnce(new NetworkDropError('unreachable'));
    const chartUpload = renderUpload();
    expect(await uploadFile(chartUpload, PHOTO)).toBeNull();
    expect(chartUpload.current.failure?.message).toBe(NEEDS_NETWORK);
  });

  it('turns down a file that is too large, with the limit, and sends nothing', async () => {
    const server = answerUpload(200, true);
    const chartUpload = renderUpload();
    const heavy = new File(['photo'], 'chart.png', { type: 'image/png' });
    Object.defineProperty(heavy, 'size', { value: FILE_DROP_MAX_BYTES + 1 });
    expect(await uploadFile(chartUpload, heavy)).toBeNull();
    expect(chartUpload.current.failure?.message).toBe(
      `File too large (max ${String(FILE_DROP_MAX_MEBIBYTES)} MB).`,
    );
    expect(server.calls).toHaveLength(0);
  });
});
