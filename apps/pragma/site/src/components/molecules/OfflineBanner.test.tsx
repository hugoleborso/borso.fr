// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { OfflineBanner } from './OfflineBanner';

// @FollowsBlueprint test-component-render
describe('the banner of the waiting changes', () => {
  afterEach(cleanup);

  it('shows nothing online while nothing waits', () => {
    render(<OfflineBanner isOnline waitingCount={0} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says how many changes wait, online and offline', () => {
    render(<OfflineBanner isOnline waitingCount={1} />);
    expect(screen.getByRole('status').textContent).toBe('1 change waiting to be sent');
    cleanup();
    render(<OfflineBanner isOnline={false} waitingCount={3} />);
    expect(screen.getByRole('status').textContent).toBe('Offline3 changes waiting to be sent');
  });

  it('promises with no network that changes are kept, and no longer says read only', () => {
    render(<OfflineBanner isOnline={false} waitingCount={0} />);
    const text = screen.getByRole('status').textContent;
    expect(text).toContain('Your changes are kept and sent when the network returns.');
    expect(text).not.toMatch(/read only/i);
  });
});
