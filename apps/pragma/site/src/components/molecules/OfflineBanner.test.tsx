// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { OfflineBanner } from './OfflineBanner';

const NOW = new Date('2026-12-25T20:00:00.000Z').getTime();
const SYNCED_TODAY = { lastSyncAt: NOW, now: NOW } as const;
const TWO_DAYS_MS = 172_800_000;

function readPill() {
  const pill = screen.getByRole('status');
  const [whole, short, state] = [
    ...pill.querySelectorAll('span[aria-hidden]:not(.rounded-full)'),
  ].map(({ textContent }) => textContent);
  return { name: pill.getAttribute('aria-label'), whole, short, state };
}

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

  it('says how many changes wait, alone online and after the state offline', () => {
    render(<OfflineBanner isOnline waitingCount={1} {...SYNCED_TODAY} />);
    expect(readPill()).toEqual({
      name: '1 change waiting to be sent',
      whole: '1 waiting',
      short: '1',
      state: '1',
    });
    cleanup();
    render(<OfflineBanner isOnline={false} waitingCount={3} {...SYNCED_TODAY} />);
    expect(readPill()).toEqual({
      name: 'Offline · 3 changes waiting to be sent',
      whole: 'Offline · 3 waiting',
      short: 'Offline · 3',
      state: 'Offline',
    });
  });

  it('dates the data that is not from the same day, only while offline', () => {
    const old = { lastSyncAt: NOW - TWO_DAYS_MS, now: NOW };
    render(<OfflineBanner isOnline={false} waitingCount={0} {...old} />);
    expect(readPill()).toEqual({
      name: 'Offline · data from December 23',
      whole: 'Offline · Dec 23',
      short: 'Offline · Dec 23',
      state: 'Offline · Dec 23',
    });
    cleanup();
    render(<OfflineBanner isOnline waitingCount={1} {...old} />);
    expect(readPill().whole).toBe('1 waiting');
  });

  it('tells a screen reader the whole sentence, politely, and never wraps', () => {
    render(<OfflineBanner isOnline={false} waitingCount={2} {...SYNCED_TODAY} />);
    const pill = screen.getByRole('status');
    expect(pill.getAttribute('aria-live')).toBe('polite');
    expect(pill.querySelector('.sr-only')?.textContent).toBe(readPill().name);
    expect(pill.classList.contains('whitespace-nowrap')).toBe(true);
  });

  it('takes no part in the rules that tighten a page under a strip', () => {
    render(<OfflineBanner isOnline={false} waitingCount={2} {...SYNCED_TODAY} />);
    expect(document.querySelector('[data-top-strip]')).toBeNull();
  });
});
