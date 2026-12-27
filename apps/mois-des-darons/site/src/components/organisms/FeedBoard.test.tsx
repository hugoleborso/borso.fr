import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { measureClassLength, measureCssLength } from '../../styles/css-length.test-utils';
import { FeedBoard } from './FeedBoard';

const TONDEUSE = {
  id: 'm1',
  pseudo: 'Tondeuse',
  goalPoints: 350,
  isAdmin: false,
  photoVersion: null,
};
const MOUSTACHE = { ...TONDEUSE, id: 'm2', pseudo: 'Moustache', isAdmin: true };
const SUCCESS = {
  id: 's1',
  task: { id: 'run', title: 'Aller courir' },
  declaredBy: { memberId: 'm1', pseudo: 'Tondeuse', photoVersion: null },
  declaredAt: '2027-01-17T10:00:00.000Z',
  points: 20,
  proof: 'none',
  isProofAdminsOnly: false,
  isRefused: false,
} as const;
const RUN = { id: 'run', title: 'Aller courir', points: 20, isDone: false };

function renderFeed(changed: Partial<ComponentProps<typeof FeedBoard>>) {
  const spies = {
    onOpen: vi.fn(),
    onRefuse: vi.fn(),
    onClose: vi.fn(),
    onDeclareAgain: vi.fn(),
    onLeave: vi.fn(),
  };
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close: vi.fn(),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FeedBoard
        member={TONDEUSE}
        phase="running"
        successes={[SUCCESS]}
        choices={[RUN]}
        openedId={null}
        isRefusing={false}
        {...spies}
        {...changed}
      />
    </QueryClientProvider>,
  );
  return spies;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('FeedBoard', () => {
  it('draws the successes of every day in one list, the only thing that may scroll', () => {
    const earlier = { ...SUCCESS, id: 's0', declaredAt: '2027-01-16T10:00:00.000Z' };
    renderFeed({ successes: [SUCCESS, earlier] });

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    const [feed] = screen.getAllByRole('list');
    expect(feed?.children).toHaveLength(2);
  });

  it('offers the refusal to an admin alone', async () => {
    renderFeed({});
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();
    const { onRefuse } = renderFeed({ member: MOUSTACHE });
    await userEvent.click(screen.getByRole('button', { name: 'Refuser la réussite de Tondeuse' }));
    expect(onRefuse).toHaveBeenCalledWith('s1');
  });

  it('shows a lock in place of a private proof, and opens a photo that may be seen', async () => {
    renderFeed({ successes: [{ ...SUCCESS, proof: 'admins-only', isProofAdminsOnly: true }] });
    expect(screen.getByRole('img', { name: 'Preuve réservée aux admins' })).toBeTruthy();
    cleanup();
    const { onOpen } = renderFeed({ successes: [{ ...SUCCESS, proof: 'visible' }] });
    await userEvent.click(screen.getByRole('button', { name: 'Agrandir la preuve de Tondeuse' }));
    expect(onOpen).toHaveBeenCalledWith('s1');
  });

  it.each([
    { width: 667, height: 375 },
    { width: 667, height: 375, hasInstallInvitation: true },
  ])('keeps a photo whole between the edge and the bar of a phone held sideways', (phone) => {
    renderFeed({ successes: [{ ...SUCCESS, proof: 'visible' }] });
    const photo = screen.getByRole('button', { name: 'Agrandir la preuve de Tondeuse' });
    const bars = measureCssLength('var(--bar-height) + var(--install-height)', phone);
    expect(measureClassLength(photo, 'max-lg:max-h', phone) + bars).toBeLessThan(phone.height);
  });

  it('gives its author the reason of a refusal and the way to declare again', async () => {
    const refused = { ...SUCCESS, isRefused: true, refusalReason: 'Photo floue' };
    const { onDeclareAgain } = renderFeed({ successes: [refused] });
    expect(screen.getByText('Refusée')).toBeTruthy();
    expect(screen.getByText('Photo floue')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Redéclarer' }));
    expect(onDeclareAgain).toHaveBeenCalledWith('run');
  });

  it('refuses only with a reason', async () => {
    const send = vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json({ success: { ...SUCCESS, isRefused: true } })),
    );
    vi.stubGlobal('fetch', send);
    const { onClose } = renderFeed({ member: MOUSTACHE, openedId: 's1', isRefusing: true });
    await userEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    expect(screen.getByText('Il manque le motif')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Motif'), 'Photo floue');
    await userEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(send.mock.calls[0]?.[1]?.body).toBe('{"reason":"Photo floue"}');
  });

  it('offers the next action of an empty feed', async () => {
    const { onLeave } = renderFeed({ successes: [] });
    await userEvent.click(screen.getByRole('button', { name: "C'est fait" }));
    expect(onLeave).toHaveBeenCalledWith('declare');
  });
});
