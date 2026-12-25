// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { stubLayout } from '../molecules/layout.test-utils';
import { SongLinksPanel } from './SongLinksPanel';

const YOUTUBE = {
  url: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I',
  provider: 'youtube',
  comment: 'Live',
} as const;
const DEEZER = {
  url: 'https://www.deezer.com/track/67238735',
  provider: 'deezer',
  comment: '',
} as const;

// @FollowsBlueprint test-component-render
describe('SongLinksPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows one player at a time, chosen by provider', async () => {
    const user = userEvent.setup();
    render(<SongLinksPanel links={[YOUTUBE, DEEZER]} />);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    expect(document.querySelector('iframe')?.title).toContain('youtube');
    expect(screen.getByText('Live')).toBeTruthy();
    expect(document.querySelector('iframe')?.closest('.min-h-30')).not.toBeNull();

    await user.click(screen.getByRole('radio', { name: 'Deezer' }));

    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    expect(document.querySelector('iframe')?.title).toContain('deezer');
  });

  it('picks the link in a select when the providers do not fit on one line', () => {
    const restoreLayout = stubLayout({ clientWidth: 343, scrollWidth: 409 });
    render(<SongLinksPanel links={[YOUTUBE, DEEZER]} />);
    const select = screen.getByRole('combobox', { name: 'External links' });
    fireEvent.change(select, { target: { value: '1' } });
    expect(document.querySelector('iframe')?.title).toContain('deezer');
    restoreLayout();
  });

  it('offers no choice for a single link, and says when there is none', () => {
    render(<SongLinksPanel links={[YOUTUBE]} />);
    expect(screen.queryByRole('radio')).toBeNull();
    cleanup();
    render(<SongLinksPanel links={[]} />);
    expect(screen.getByText('No link for this song.')).toBeTruthy();
  });
});
