import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { stubModalDialogs } from '../../lib/modal-dialog.test-utils';
import { stubTextBoxes } from '../../lib/text-box.test-utils';
import { LongText } from './LongText';

const TEXT = 'Garder le reçu.\nLe ranger dans le bon classeur.';

beforeAll(stubModalDialogs);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-component-render
describe('LongText', () => {
  it('shows a short text whole and offers nothing to open', () => {
    stubTextBoxes({ boxHeight: 48, textHeight: 48 });
    render(<LongText title="Motif" text={TEXT} fit="two-lines" />);
    expect(screen.getByText(/Garder le reçu/u).textContent).toBe(TEXT);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens a cut text whole in a viewer, and closes back on its first lines', async () => {
    stubTextBoxes({ boxHeight: 48, textHeight: 480 });
    render(<LongText title="Motif" text={TEXT} fit="two-lines" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Tout lire' }));
    const viewer = screen.getByRole('dialog', { name: 'Motif' });
    const [shown] = within(viewer).getAllByText(/Garder le reçu/u);
    expect(shown?.textContent).toBe(TEXT);
    expect(shown?.className).not.toContain('line-clamp');
    expect(shown?.closest('[data-text-viewer]')).not.toBeNull();
    await userEvent.click(within(viewer).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each(['two-lines', 'by-height'] as const)(
    'keeps the tap area of a %s text off what stands below',
    (fit) => {
      stubTextBoxes({ boxHeight: 48, textHeight: 480 });
      render(<LongText title="Motif" text={TEXT} fit={fit} />);
      const { classList } = screen.getByRole('button', { name: 'Tout lire' });
      expect([...classList].filter((name) => name.startsWith('-bottom-'))).toEqual([]);
    },
  );
});
