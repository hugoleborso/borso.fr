// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { listWrites, stubBand } from '../../lib/band/band-start.test-utils';
import { createIsolatedQueryClient } from '../../lib/queries/queries.test-utils';
import { AttachSetlistDialog } from './AttachSetlistDialog';

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const FIRST_ID = '22222222-2222-4222-8222-222222222222';
const SECOND_ID = '33333333-3333-4333-8333-333333333333';

function buildSetlist(id: string, name: string) {
  return {
    id,
    name,
    kind: null,
    status: 'locked',
    sessionIds: [],
    songIds: [],
    songCount: 0,
    targetSongCount: 12,
    sessionPlaces: [],
  };
}

// @FollowsBlueprint test-jsdom-gap-stub
function stubDialogModalMissingFromJsdom(): void {
  function stubShowModal(this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  }
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: stubShowModal,
  });
}

// @FollowsBlueprint test-component-render
describe('AttachSetlistDialog', () => {
  beforeEach(stubDialogModalMissingFromJsdom);
  afterEach(cleanup);

  it('attaches a second setlist tapped while the first is being attached', async () => {
    const setlists = [buildSetlist(FIRST_ID, 'Petit Bain'), buildSetlist(SECOND_ID, 'Olympia')];
    const band = stubBand(
      { '/api/setlists': { setlists } },
      async () => await new Promise<never>(() => undefined),
    );
    const client = createIsolatedQueryClient();
    render(
      <BandProvider client={client} isSendingChanges>
        <AttachSetlistDialog sessionId={SESSION_ID} onClose={() => undefined} onCreateNew={null} />
      </BandProvider>,
    );
    const second = await screen.findByRole('button', { name: /Olympia/ });
    fireEvent.click(screen.getByRole('button', { name: /Petit Bain/ }));
    await waitFor(() => expect(listWrites(band)).toHaveLength(1));
    expect(second.matches(':disabled')).toBe(false);
  });
});
