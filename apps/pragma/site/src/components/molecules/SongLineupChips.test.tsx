// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { SongLineupChips } from './SongLineupChips';

const ROWS = [
  {
    memberId: 'lea',
    memberName: 'Léa',
    memberColor: '#e07a5f',
    instruments: [
      { instrumentId: 'voice', instrumentName: 'Lead vocals', icon: 'mic-vocal' },
      { instrumentId: 'guitar', instrumentName: 'Guitar', icon: 'guitar' },
    ],
  },
  { memberId: 'tom', memberName: 'Tom', memberColor: '#3d8b8b', instruments: [] },
] as const;

// @FollowsBlueprint test-component-render
describe('SongLineupChips', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws one chip per member, as their mark and the icon of each instrument they hold, with no name and no mastery', () => {
    render(<SongLineupChips rows={ROWS} onEdit={vi.fn()} />);
    const chips = screen.getAllByRole('listitem');
    expect(chips.map((chip) => chip.textContent)).toEqual(['L', 'T']);
    const leaChip = chips[0];
    if (leaChip === undefined) throw new Error('no chip for Léa');
    expect(
      within(leaChip)
        .getAllByRole('img')
        .map((mark) => mark.getAttribute('aria-label')),
    ).toEqual(['Léa', 'Lead vocals', 'Guitar']);
  });

  it('opens the lineup editor from its edit button', () => {
    const onEdit = vi.fn();
    render(<SongLineupChips rows={ROWS} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('puts its edit button beside the chips on the phone, so the lineup takes one row less', () => {
    render(<SongLineupChips rows={ROWS} onEdit={vi.fn()} />);
    expect(screen.getByRole('list').classList.contains('max-sm:row-start-2')).toBe(true);
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(edit.classList.contains('max-sm:row-start-2')).toBe(true);
    expect(within(edit).getByText('Edit').classList.contains('max-sm:sr-only')).toBe(true);
  });

  it('puts its edit button at the right edge, beside the notice, when nobody plays the song', () => {
    render(<SongLineupChips rows={[]} onEdit={vi.fn()} />);
    const notice = screen.getByText('No lineup yet').closest('.max-sm\\:row-start-2');
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(notice).not.toBeNull();
    expect(notice?.contains(edit)).toBe(false);
    expect(notice?.parentElement).toBe(edit.parentElement);
  });

  it('says the song has no lineup yet when nobody plays it', () => {
    render(<SongLineupChips rows={[]} onEdit={vi.fn()} />);
    expect(screen.getByText('No lineup yet')).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
