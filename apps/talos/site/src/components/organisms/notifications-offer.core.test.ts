import { describe, expect, it } from 'vitest';
import { selectNotificationOffer } from './notifications-offer.core';

describe('selectNotificationOffer', () => {
  it('hides the offer where push does not exist', () => {
    expect(selectNotificationOffer(false, 'granted', true)).toBe('unsupported');
  });

  it('says so when the owner refused the permission', () => {
    expect(selectNotificationOffer(true, 'denied', false)).toBe('denied');
  });

  it('offers to enable until the permission is granted and the subscription saved', () => {
    expect(selectNotificationOffer(true, 'default', false)).toBe('offer');
    expect(selectNotificationOffer(true, 'default', true)).toBe('offer');
    expect(selectNotificationOffer(true, 'granted', false)).toBe('offer');
  });

  it('reports enabled once both hold', () => {
    expect(selectNotificationOffer(true, 'granted', true)).toBe('enabled');
  });
});
