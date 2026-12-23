import { describe, expect, it } from 'vitest';
import { clearDraft, putDraft, settleDraft, takeDraft } from './sheet-draft.utils';

const KEY = 'new';

// @FollowsBlueprint test-pure-unit
describe('sheet drafts', () => {
  it('keeps a draft until it is cleared, without touching the map it was given', () => {
    const empty = new Map<string, string>();
    const drafts = putDraft(empty, KEY, 'Imprimer les setlists');
    expect(takeDraft(drafts, KEY)).toBe('Imprimer les setlists');
    expect(takeDraft(empty, KEY)).toBeNull();
    const cleared = clearDraft(drafts, KEY);
    expect(takeDraft(cleared, KEY)).toBeNull();
    expect(takeDraft(drafts, KEY)).toBe('Imprimer les setlists');
  });

  it('keeps one draft per key', () => {
    const drafts = putDraft(putDraft(new Map<string, string>(), 'task-a', 'A'), 'task-b', 'B');
    expect(takeDraft(drafts, 'task-a')).toBe('A');
    expect(takeDraft(drafts, 'task-b')).toBe('B');
  });

  it('answers the same map when there is nothing to clear', () => {
    const drafts = new Map<string, string>();
    expect(clearDraft(drafts, KEY)).toBe(drafts);
  });

  it('forgets only what was sent, and keeps what was typed since', () => {
    const drafts = putDraft(new Map<string, string>(), KEY, 'sent');
    expect(settleDraft(drafts, KEY, { sent: 'sent', latest: 'sent' }).size).toBe(0);
    const later = settleDraft(drafts, KEY, { sent: 'sent', latest: 'sent, and more' });
    expect(takeDraft(later, KEY)).toBe('sent, and more');
    expect(settleDraft(later, KEY, { sent: 'sent', latest: 'sent' })).toBe(later);
  });
});
