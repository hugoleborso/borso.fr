import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { membersKeys } from '../../lib/queries/members.queries';
import { standingsKeys } from '../../lib/queries/standings.queries';
import { successesKeys } from '../../lib/queries/successes.queries';
import { PortraitPicker } from './PortraitPicker';

const { upload } = vi.hoisted(() => ({
  upload: vi.fn<(photo: unknown) => Promise<{ objectKey: string }>>(),
}));

vi.mock('../../lib/queries/photos.queries', async () => {
  const { useMutation } = await import('@tanstack/react-query');
  return { useUploadPhoto: () => useMutation({ mutationFn: upload }) };
});

const MEMBER = { id: 'm1', pseudo: 'Moustache', goalPoints: 1, isAdmin: false, photoVersion: null };
const PHOTO = new File(['jpeg'], 'moi.jpg', { type: 'image/jpeg' });

function renderPicker(queryClient = new QueryClient()) {
  const send = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ member: { ...MEMBER, photoVersion: 'v1' } })),
  );
  vi.stubGlobal('fetch', send);
  render(
    <QueryClientProvider client={queryClient}>
      <PortraitPicker member={MEMBER} isFrozen={false} />
    </QueryClientProvider>,
  );
  return send;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  upload.mockReset();
});

// @FollowsBlueprint test-component-render
describe('PortraitPicker', () => {
  it('makes the uploaded photo the portrait', async () => {
    upload.mockResolvedValue({ objectKey: 'portraits/p1' });
    const send = renderPicker();
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), PHOTO);
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledOnce();
    });
    expect(upload.mock.calls[0]?.[0]).toEqual({ file: PHOTO, purpose: 'portrait' });
    expect(send.mock.calls[0]?.[1]?.body).toBe('{"objectKey":"portraits/p1"}');
  });

  it.each([
    ['the standings', standingsKeys.all],
    ['the team', membersKeys.all],
    ['the feed', successesKeys.all],
  ])('has %s read again, so they show the new portrait', async (_screen, queryKey) => {
    upload.mockResolvedValue({ objectKey: 'portraits/p1' });
    const queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, {});
    renderPicker(queryClient);
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), PHOTO);
    await vi.waitFor(() => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

  it('says so and keeps the portrait when the upload fails', async () => {
    upload.mockRejectedValue(new Error('refused'));
    const send = renderPicker();
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), PHOTO);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
});
