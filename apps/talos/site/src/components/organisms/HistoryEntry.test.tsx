// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { HistoryEntry } from './HistoryEntry';

// @FollowsBlueprint test-component-render
describe('a past brief or review', () => {
  afterEach(cleanup);

  it('opens straight into the text viewer, with the back arrow outside of it', () => {
    render(
      <MemoryRouter>
        <HistoryEntry
          entry={{
            heading: 'Semaine 51',
            markdown: 'Une bonne semaine.',
            pageTitles: undefined,
            isPending: false,
            error: null,
            refetch: () => undefined,
            sheet: { title: 'Semaine 51', subject: { kind: 'scan' } },
            backTo: '/history',
          }}
        />
      </MemoryRouter>,
    );
    const viewer = document.querySelector('[data-text-viewer]');
    expect(viewer?.textContent).toContain('Semaine 51');
    expect(viewer?.textContent).toContain('Une bonne semaine.');
    expect(viewer?.contains(screen.getByRole('link', { name: 'Retour' }))).toBe(false);
  });
});
