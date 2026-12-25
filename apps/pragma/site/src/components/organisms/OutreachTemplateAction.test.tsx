// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { useSaveOutreachTemplate } from '../../lib/queries/outreach.queries';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { OutreachTemplateAction } from './OutreachTemplateAction';

const KEPT = 'Kept on this phone, not sent yet';

function OpenAction(): JSX.Element {
  const saving = useSaveOutreachTemplate();
  return (
    <OutreachTemplateAction
      template="Hello"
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

  beforeEach(() => {
    vi.useFakeTimers();
    rememberSessionMember('member-1');
    answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <OpenAction />
      </QueryClientProvider>,
    );
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    forgetSessionMember();
    vi.useRealTimers();
  });

  it.each([
    [200, 'Message saved.'],
    [400, null],
  ])('says kept while the server is late, then after a %s says %s', async (status, said) => {
    fireEvent.click(screen.getByRole('button', { name: 'Save the message' }));
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.getByText(KEPT)).toBeTruthy();
    answer.resolve(jsonResponse({ body: 'Hello' }, status));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.queryByText(KEPT)).toBeNull();
    expect(screen.queryByText('Message saved.')?.textContent ?? null).toBe(said);
  });
});
