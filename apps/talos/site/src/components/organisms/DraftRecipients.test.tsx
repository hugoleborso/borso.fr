// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { DraftRecipients } from './DraftRecipients';

const LONG_NAME = 'Atelier Acme avec Alexandre-Emmanuel de Montgolfier';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

// @FollowsBlueprint test-component-render
describe('the recipients of a draft', () => {
  afterEach(cleanup);

  it('wrap a long name inside its chip, on the draft and in the sheet of all of them', () => {
    const recipients = [1, 2, 3, 4].map((rank) => ({
      name: `${LONG_NAME} ${rank}`,
      ...(rank === 1 ? {} : { page: `p/${rank}` }),
    }));
    render(
      <MemoryRouter>
        <DraftRecipients recipients={recipients} droppedCount={0} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('+2'));
    const chips = screen.getAllByText(new RegExp(LONG_NAME));
    expect(chips).toHaveLength(6);
    for (const chip of chips) {
      const classes = chip.className.split(' ');
      expect(classes).toEqual(
        expect.arrayContaining(['whitespace-normal', 'max-w-full', 'h-auto']),
      );
      expect(classes).not.toContain('whitespace-nowrap');
      expect(classes).not.toContain('h-6');
    }
    for (const row of screen.getAllByRole('listitem')) {
      expect(row.className.split(' ')).toContain('py-1');
    }
  });
});
