import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { SceneTitle } from './components/atoms/SceneTitle';
import { HolderTileGroup } from './components/molecules/HolderTileGroup';
import { SketchClipBlock } from './components/molecules/SketchClipBlock';
import { SongNotesFields } from './components/molecules/SongNotesFields';
import { VoteCatalogRow } from './components/molecules/VoteCatalogRow';
import { ConcertEditForm } from './components/organisms/ConcertEditForm';
import { SetlistOrderList } from './components/organisms/SetlistOrderList';

const CUTTING_PATTERN = /\b(truncate|line-clamp-\w+|text-ellipsis)\b/;
const FILES_CUTTING_A_LONG_TEXT = ['./components/molecules/ReadableText.tsx'];
const SMALLEST_COMPONENT_COUNT = 50;
const LONG_NAME = 'Maximilien-Alexandre';
const LONG_TITLE = "Don't Stop Believin' (version acoustique longue)";

function isWrittenWhole(text: string): boolean {
  const written = screen.getByText(text);
  const isWrapping = written.classList.contains('break-words');
  const isCut = written.closest('[class*="truncate"], [class*="line-clamp"]') !== null;
  return isWrapping && !isCut;
}

// @FollowsBlueprint test-component-render
describe('every pragma screen shows its names whole', () => {
  afterEach(cleanup);

  it('cuts no name in any component', () => {
    const sources = import.meta.glob<string>('./**/*.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const cuttingFiles = Object.entries(sources)
      .filter(([file]) => !file.endsWith('.test.tsx'))
      .filter(([, source]) => CUTTING_PATTERN.test(source))
      .map(([file]) => file);
    expect(Object.keys(sources).length).toBeGreaterThan(SMALLEST_COMPONENT_COUNT);
    expect(cuttingFiles).toEqual(FILES_CUTTING_A_LONG_TEXT);
  });

  it('wraps the names of the gear holders, three on a line', () => {
    render(
      <HolderTileGroup
        venueName="La Cave à Musique du Faubourg Saint-Antoine"
        pickedKey={null}
        onPick={vi.fn()}
        tiles={[
          {
            holderKey: 'member-1',
            member: { id: 'member-1', firstName: LONG_NAME, color: '#123456' },
            installedCount: 1,
            totalCount: 2,
            installedPercent: 50,
          },
        ]}
      />,
    );
    expect(isWrittenWhole(LONG_NAME)).toBe(true);
    expect(screen.getByRole('group').classList.contains('grid-cols-3')).toBe(true);
    expect(screen.getByRole('button').classList.contains('whitespace-normal')).toBe(true);
  });

  it('names each member whole beside the friends field of a concert', () => {
    render(
      <ConcertEditForm
        members={[{ id: 'member-1', firstName: LONG_NAME, color: '#123456' }]}
        initial={{ venue: '', capacity: '', friends: {} }}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(isWrittenWhole(LONG_NAME)).toBe(true);
  });

  it('writes the title and the artist whole on a vote row', () => {
    render(
      <ul>
        <VoteCatalogRow
          title={LONG_TITLE}
          artist="Mark Ronson feat. Bruno Mars"
          deezerAlbumId={null}
          points={0}
          remainingPoints={3}
          isNew={false}
          onStep={vi.fn()}
        />
      </ul>,
    );
    expect(isWrittenWhole(LONG_TITLE)).toBe(true);
    expect(isWrittenWhole('Mark Ronson feat. Bruno Mars')).toBe(true);
  });

  it('lets a row of the setlist order grow with its title', () => {
    render(
      <SetlistOrderList
        rows={[
          {
            id: 'row-1',
            kind: 'song',
            title: LONG_TITLE,
            durationSeconds: 207,
            entryEnergy: 2,
            songEnergy: 2,
          },
        ]}
        onReorder={vi.fn()}
        onEnergyChange={vi.fn()}
      />,
    );
    expect(isWrittenWhole(LONG_TITLE)).toBe(true);
    const row = screen.getByText(LONG_TITLE).closest('li');
    expect(row?.classList.contains('min-h-11')).toBe(true);
    expect(row?.classList.contains('h-11')).toBe(false);
  });

  it('draws a long title smaller on stage, and whole', () => {
    render(<SceneTitle title={LONG_TITLE} />);
    expect(isWrittenWhole(LONG_TITLE)).toBe(true);
    const title = screen.getByRole('heading', { name: LONG_TITLE });
    expect(title.classList.contains('text-title')).toBe(true);
    expect(title.classList.contains('sm:text-stage-hero')).toBe(true);
  });

  it('writes the title of a sketch clip whole, however short the clip', () => {
    render(
      <DndContext>
        <SortableContext items={[]}>
          <SketchClipBlock
            clip={{
              id: 'clip-1',
              title: LONG_TITLE,
              leftPixels: 80,
              widthPixels: 24,
              laneId: 'lane-1',
              inspirationId: 'inspiration-1',
              offsetSeconds: 10,
            }}
            label="Clip"
            onTap={vi.fn()}
          />
        </SortableContext>
      </DndContext>,
    );
    const block = screen.getByRole('button');
    expect(within(block).getByText(LONG_TITLE).classList.contains('min-w-min')).toBe(true);
    expect(block.classList.contains('overflow-hidden')).toBe(false);
    expect(block.style.marginLeft).toBe('80px');
  });

  it('gives the free notes the height that is left, and scrolls them inside their field', () => {
    render(
      <SongNotesFields
        structureNotes=""
        gimmickNotes=""
        notes={'Remarque. '.repeat(183)}
        onStructureChange={vi.fn()}
        onGimmickChange={vi.fn()}
        onNotesChange={vi.fn()}
      />,
    );
    const notes = screen.getByLabelText('Free comments');
    expect(notes.classList.contains('flex-1')).toBe(true);
    expect(notes.classList.contains('resize-none')).toBe(true);
    expect(notes.classList.contains('overflow-hidden')).toBe(false);
    expect(notes.style.height).toBe('');
  });
});
