// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { OfflineBanner } from './OfflineBanner';

const NOW = new Date('2026-12-25T20:00:00.000Z').getTime();
const SYNCED_TODAY = { lastSyncAt: NOW, now: NOW } as const;
const TWO_DAYS_MS = 172_800_000;

// @FollowsBlueprint test-component-render
describe('the banner of the waiting changes', () => {
  afterEach(cleanup);

  it('shows nothing online while nothing waits', () => {
    render(<OfflineBanner isOnline waitingCount={0} {...SYNCED_TODAY} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps its dot round beside a long sentence', () => {
    render(<OfflineBanner isOnline={false} waitingCount={0} {...SYNCED_TODAY} />);
    const dot = screen.getByRole('status').querySelector('[aria-hidden]');
    expect(dot?.classList.contains('shrink-0')).toBe(true);
  });

  it('says how many changes wait, online and offline', () => {
    render(<OfflineBanner isOnline waitingCount={1} {...SYNCED_TODAY} />);
    expect(screen.getByRole('status').textContent).toBe('1 change waiting to be sent');
    cleanup();
    render(<OfflineBanner isOnline={false} waitingCount={3} {...SYNCED_TODAY} />);
    expect(screen.getByRole('status').textContent).toBe('Offline3 changes waiting to be sent');
  });

  it('promises with no network that changes are kept, and no longer says read only', () => {
    render(<OfflineBanner isOnline={false} waitingCount={0} {...SYNCED_TODAY} />);
    const text = screen.getByRole('status').textContent;
    expect(text).toContain('Your changes are kept and sent when the network returns.');
    expect(text).not.toMatch(/read only/i);
  });
  it('dates the data that is not from the same day, only while offline', () => {
    const old = { lastSyncAt: NOW - TWO_DAYS_MS, now: NOW };
    render(<OfflineBanner isOnline={false} waitingCount={0} {...old} />);
    expect(screen.getByRole('status').textContent).toContain('Offline · data from December 23');
    cleanup();
    render(<OfflineBanner isOnline waitingCount={1} {...old} />);
    expect(screen.getByRole('status').textContent).toBe('1 change waiting to be sent');
  });
});
