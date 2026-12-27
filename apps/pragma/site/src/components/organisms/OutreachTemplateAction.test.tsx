// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { stubBand, whenBandIsRead } from '../../lib/band/band-start.test-utils';
import { useSaveOutreachTemplate } from '../../lib/queries/outreach.queries';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { OutreachTemplateAction } from './OutreachTemplateAction';

const KEPT = 'Kept on this phone, not sent yet';

function OpenAction(): JSX.Element {
  const saving = useSaveOutreachTemplate();
  return (
    <OutreachTemplateAction
      template="Good evening"
      stored="Hello"
      isOpen
      onOpenChange={() => undefined}
      saving={saving}
    />
  );
}

// @FollowsBlueprint test-component-render
describe('the outreach message sheet', () => {
  let stub: FetchStub | null = null;
  let answer = deferred<Response>();

  beforeEach(async () => {
    answer = deferred<Response>();
    const written = answer.promise;
    stub = stubBand({ '/api/outreach/template': { body: 'Hello' } }, async () => await written);
    const client = createIsolatedQueryClient();
    render(
      <BandProvider isSendingChanges client={client}>
        <OpenAction />
      </BandProvider>,
    );
    await whenBandIsRead(client);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    stub?.restore();
  });

  it.each([
    [200, 'Message saved.'],
    [400, null],
  ])('says kept while the server is late, then after a %s says %s', async (status, said) => {
    fireEvent.click(screen.getByRole('button', { name: 'Save the message' }));
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.getByText(KEPT)).toBeTruthy();
    answer.resolve(jsonResponse({ body: 'Good evening' }, status));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.queryByText(KEPT)).toBeNull();
    expect(screen.queryByText('Message saved.')?.textContent ?? null).toBe(said);
  });
});
