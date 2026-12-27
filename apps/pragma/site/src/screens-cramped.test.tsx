// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { BottomActions } from './components/atoms/BottomActions';
import { Button } from './components/atoms/Button';
import { SceneTitle } from './components/atoms/SceneTitle';
import { FreeSlotRow } from './components/molecules/FreeSlotRow';
import { InstallCommandBlock } from './components/molecules/InstallCommandBlock';
import { SceneFacts } from './components/molecules/SceneFacts';
import { SegmentedChoice } from './components/molecules/SegmentedChoice';
import { Sheet } from './components/molecules/Sheet';
import { SHEET_BODY_CLASS } from './components/molecules/sheet.variants';

const CRAMPED_ROOM_VARIANT =
  /@custom-variant cramped-room \{\s*@media \(orientation: landscape\) and \(height < 32rem\) and \(width < 64rem\), \(width < 22\.5rem\) \{\s*html:not\(:has\(\[data-gear-stage\]\)\) & \{\s*@slot;/;

function readSource(path: string): string {
  return readFileSync(`${import.meta.dirname}/${path}`, 'utf8');
}

describe('every control on a phone held sideways or 320 px wide', () => {
  afterEach(cleanup);

  it('reaches no phone of 360 px or more held upright, no computer and not the 3D stage', () => {
    expect(readSource('styles/tokens.css')).toMatch(CRAMPED_ROOM_VARIANT);
  });

  it('lets a page made for one screen grow and scroll', () => {
    expect(readSource('components/organisms/AppShell.tsx')).toMatch(
      /has-\[\[data-fits-screen\]\]:h-\(--screen-height\) cramped-room:h-auto!/,
    );
  });

  it('scrolls a sheet with a tall top as one, its buttons kept at the bottom', () => {
    render(
      <Sheet
        title="Flammes"
        label="Flammes"
        onClose={vi.fn()}
        subheader={<div data-scrolls-when-cramped>6</div>}
        footer={<span>Fermer la liste</span>}
      >
        Hugo
      </Sheet>,
    );
    expect(screen.getByRole('dialog').className).toContain(
      'cramped-room:has-[[data-scrolls-when-cramped]]:overflow-y-auto',
    );
    expect(SHEET_BODY_CLASS).toContain(
      'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:flex-none',
    );
    expect(screen.getByText('Fermer la liste').parentElement?.className).toContain(
      'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:sticky',
    );
  });

  it.each(['StreakSheet', 'SetlistSongPicker'])('scrolls %s that way', (sheet) => {
    expect(readSource(`components/organisms/${sheet}.tsx`)).toContain('data-scrolls-when-cramped');
  });

  it('puts a choice that is too wide on a second line', () => {
    render(
      <SegmentedChoice
        legend="Connexion"
        options={[{ value: 'connected', label: 'Connectés' }]}
        value="connected"
        onChange={vi.fn()}
      />,
    );
    const choices = screen.getByRole('radiogroup').firstElementChild;
    expect(choices?.classList.contains('flex-wrap')).toBe(true);
    expect(choices?.classList.contains('max-w-full')).toBe(true);
  });

  it('puts the copy button under the name of an assistant rather than breaking the name', () => {
    render(<InstallCommandBlock brand="claude" label="Claude Code" snippet="claude" />);
    const name = screen.getByText('Claude Code');
    expect(name.classList.contains('flex-[1_1_min-content]')).toBe(true);
    expect(name.parentElement?.classList.contains('flex-wrap')).toBe(true);
  });

  it('wraps the words of a button that is too long, rather than spilling them', () => {
    render(<Button icon="check">Enregistrer mon mot de passe</Button>);
    const classes = screen.getByRole('button').classList;
    expect(classes.contains('cramped-room:max-w-full')).toBe(true);
    expect(classes.contains('cramped-room:whitespace-normal')).toBe(true);
  });

  it('puts the button of a free slot, and the line above the energy curve, on a line of their own', () => {
    render(
      <ul>
        <FreeSlotRow day="sam. 26 déc." hours="10:00 – 00:00" onBook={vi.fn()} />
      </ul>,
    );
    expect(screen.getByRole('listitem').classList.contains('cramped-room:flex-wrap')).toBe(true);
    expect(screen.getByText('sam. 26 déc.').parentElement?.className).toContain(
      'cramped-room:min-w-fit',
    );
    expect(readSource('components/organisms/SetlistOrderList.tsx')).toContain(
      'cramped-room:flex-wrap',
    );
  });

  it('keeps two bottom buttons side by side inside the screen', () => {
    render(
      <BottomActions>
        <button type="button">Annuler</button>
      </BottomActions>,
    );
    const strip = screen.getByRole('button').parentElement;
    expect(strip?.className).toContain('cramped-room:gap-1');
    expect(strip?.className).toContain('cramped-room:*:px-3');
  });

  it('gives the header of the public vote the same margin as its page', () => {
    const page = readSource('routes/vote/VotePage.tsx');
    expect(page).toMatch(/<main className="[^"]*\bsm:px-8\b/);
    expect(page).toMatch(/<PinnedHeader className="[^"]*\bsm:-mx-8\b[^"]*\bsm:px-8\b/);
    expect(page).not.toContain('sm:-mx-9');
  });

  it('leaves room for the chords of a song with a very long title, held sideways', () => {
    const long = 'Slow Burn avec une fin ouverte puis une reprise avec un refrain.';
    render(<SceneTitle title={long} />);
    const title = screen.getByText(long);
    expect(title.classList.contains('phone-landscape:line-clamp-2')).toBe(true);
    expect(title.title).toBe(long);
    cleanup();
    render(
      <SceneFacts
        headline={{ title: long, artist: long, tonalityLabel: 'Am', energy: 3, capo: null }}
      />,
    );
    expect(screen.getByTitle(long).classList.contains('phone-landscape:line-clamp-1')).toBe(true);
    expect(readSource('routes/setlists/SetlistScenePage.tsx')).toContain(
      '<p className={CAPTION_CLASS} title={setlistName}>',
    );
  });

  it('keeps the row of a stage item with a long name on two lines beside the stage', () => {
    expect(readSource('components/molecules/StageGearRow.tsx')).toContain(
      'stage-landscape:line-clamp-2',
    );
  });
});
