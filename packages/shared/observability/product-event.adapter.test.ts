/**
 * @vitest-environment node
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordProductEvent } from './product-event.adapter';
import { buildWideEventRun } from './wide-event.adapter';

const runInWideEvent = buildWideEventRun({ serviceName: 'an-api', recordOnSpan: vi.fn() });

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('recordProductEvent', () => {
  it('writes the event as one JSON line, which the log query reads back', () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    recordProductEvent({ event: 'game_created', mode: 'rush', expansions: ['sea'] });

    expect(write).toHaveBeenCalledExactlyOnceWith(
      '{"event":"game_created","mode":"rush","expansions":["sea"]}\n',
    );
  });

  it('also names the event in the product events of the open request', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await runInWideEvent({ 'request.id': 'request-1' }, () => {
      recordProductEvent({ event: 'game_started' });
      recordProductEvent({ event: 'seat_resumed' });
      return Promise.resolve();
    });

    const requestEvent: unknown = JSON.parse(String(write.mock.calls.at(-1)?.[0]));
    expect(requestEvent).toMatchObject({
      'request.id': 'request-1',
      'product.events': ['game_started', 'seat_resumed'],
    });
  });
});
