import { cleanup, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { useMomentLabel } from './moment-label.hook';

function MomentProbe({ iso }: { readonly iso: string }) {
  const labelMoment = useMomentLabel();
  return <p data-testid="moment">{labelMoment(iso)}</p>;
}

// @FollowsBlueprint test-hook-probe
describe('useMomentLabel', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 9, 0));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('names today and yesterday with the time of day', () => {
    render(<MomentProbe iso={new Date(2026, 11, 21, 8, 5).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Aujourd’hui · 8 h 05');
    cleanup();
    render(<MomentProbe iso={new Date(2026, 11, 20, 21, 32).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Hier · 21 h 32');
  });

  it('names an older day by its date', () => {
    render(<MomentProbe iso={new Date(2026, 11, 16, 21, 0).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Mercredi 16 déc.');
  });
});
