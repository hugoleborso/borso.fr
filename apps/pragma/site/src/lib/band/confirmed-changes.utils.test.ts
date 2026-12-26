import { describe, expect, it } from 'vitest';
import { countConfirmedChanges, readWithEveryConfirmedChange } from './confirmed-changes.utils';

// @FollowsBlueprint test-pure-unit
describe('countConfirmedChanges', () => {
  it('counts each change once', () => {
    const confirmed = countConfirmedChanges();
    expect(confirmed.count()).toBe(0);
    confirmed.add();
    confirmed.add();
    expect(confirmed.count()).toBe(2);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readWithEveryConfirmedChange', () => {
  it('reads once when no change is confirmed meanwhile', async () => {
    const reads: string[] = [];
    const answer = await readWithEveryConfirmedChange(countConfirmedChanges(), async () => {
      reads.push('read');
      return reads.length;
    });
    expect(answer).toBe(1);
  });

  it('drops an answer that may be older than a change confirmed during the read', async () => {
    const confirmed = countConfirmedChanges();
    const answers = ['before the change', 'with the change'];
    const answer = await readWithEveryConfirmedChange(confirmed, async () => {
      const [next = ''] = answers.splice(0, 1);
      if (answers.length === 1) confirmed.add();
      return next;
    });
    expect(answer).toBe('with the change');
  });
});
