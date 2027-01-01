import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordProductEvent, reportTaggedError } from './error-reporting.adapter';

const sentry = vi.hoisted(() => ({
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock('@sentry/react', () => sentry);

describe('recordProductEvent', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('leaves a breadcrumb named after the event, with its details as data', () => {
    recordProductEvent({ name: 'card_reviewed', cardKind: 'move', outcome: 'missed' });
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: 'product',
      type: 'info',
      level: 'info',
      message: 'card_reviewed',
      data: { cardKind: 'move', outcome: 'missed' },
    });
  });

  it('leaves empty data for an event with no detail', () => {
    recordProductEvent({ name: 'review_session_started' });
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: 'product',
      type: 'info',
      level: 'info',
      message: 'review_session_started',
      data: {},
    });
  });
});

describe('reportTaggedError', () => {
  it('sends the error with its tags', () => {
    const error = new Error('store');
    reportTaggedError(error, { operation: 'write' });
    expect(sentry.captureException).toHaveBeenCalledWith(error, { tags: { operation: 'write' } });
  });
});
