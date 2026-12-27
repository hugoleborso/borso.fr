// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { AutoGrowTextarea } from './components/atoms/AutoGrowTextarea';
import { BottomActions } from './components/atoms/BottomActions';
import { EnergyMeter } from './components/atoms/EnergyMeter';
import { SceneTitle } from './components/atoms/SceneTitle';
import { HolderTileGroup } from './components/molecules/HolderTileGroup';
import { InspirationCard } from './components/molecules/InspirationCard';
import { PinnedHeader } from './components/molecules/PinnedHeader';
import { stubLayout } from './components/molecules/layout.test-utils';
import { Sheet } from './components/molecules/Sheet';
import { SketchClipBlock } from './components/molecules/SketchClipBlock';
import { SongNotesFields } from './components/molecules/SongNotesFields';
import { StageChannelList } from './components/molecules/StageChannelList';
import { StageGearRow } from './components/molecules/StageGearRow';
import { VoteCatalogRow } from './components/molecules/VoteCatalogRow';
import { BarsKanban } from './components/organisms/BarsKanban';
import { ConcertEditForm } from './components/organisms/ConcertEditForm';
import { SetlistOrderList } from './components/organisms/SetlistOrderList';
import { SketchClipSheet } from './components/organisms/SketchClipSheet';
import { StageItemCard } from './components/organisms/StageItemCard';
import { TransitionStrip } from './components/organisms/TransitionStrip';

const CUTTING_PATTERN = /\b(truncate|line-clamp-\w+|text-ellipsis)\b/;
const FILES_CUTTING_A_LONG_TEXT = [
  './components/atoms/Select.tsx',
  './components/molecules/ReadableText.tsx',
  './components/molecules/RefusedChanges.tsx',
];
const READABLE_TEXT_PATTERN = /<ReadableText\b[^>]*?\stext=\{(.+?)\}(?=\s)/gs;
const FREE_TEXTS_CUT_UNTIL_READ = [
  'card.note',
  'comment.body',
  'formatItemDetail(connected)',
  'formatItemDetail(item)',
  'item.model',
  'line.text',
  'passage.note',
  'props.note',
  'props.notes',
  'row.details',
  'row.model',
  'shownLink.comment',
  "t('practice.towardsNext', { note: props.transitionNote })",
  'text',
];
const SIDEWAYS_SCROLL_PATTERN = /\boverflow-(x-auto|x-scroll|auto|scroll)\b/;
const FILES_SLIDING_ONE_LIST = [
  './components/molecules/SectionTabs.tsx',
  './components/organisms/ChordChartViewer.tsx',
  './components/organisms/SceneTransport.tsx',
  './components/organisms/SketchTimeline.tsx',
];
const BODY_RULE = /\n {2}body \{[^}]*\}/;
const TOKENS_FILE = 'styles/tokens.css';
const SHEET_FIELD_RULE = /:where\(\s*\[data-sheet-body\][\s\S]*?flex-shrink: 0;\s*\}/;
const LONG_NOTE = 'Finir sur le refrain, puis une reprise. '.repeat(50);
const SMALLEST_COMPONENT_COUNT = 50;
const LONG_NAME = 'Maximilien-Alexandre';
const LONG_TITLE = "Don't Stop Believin' (version acoustique longue)";

const COMPONENT_MODULES = import.meta.glob(['./**/*.tsx', '!./**/*.test.tsx']);

function readComponentSources(): [file: string, source: string][] {
  const files = Object.keys(COMPONENT_MODULES);
  expect(files.length).toBeGreaterThan(SMALLEST_COMPONENT_COUNT);
  return files.map((file) => [file, readFileSync(new URL(file, import.meta.url), 'utf8')]);
}

function listComponentsMatching(pattern: RegExp): string[] {
  return readComponentSources()
    .filter(([, source]) => pattern.test(source))
    .map(([file]) => file)
    .toSorted();
}

function listTextsCutUntilRead(): string[] {
  return readComponentSources()
    .flatMap(([, source]) => [...source.matchAll(READABLE_TEXT_PATTERN)])
    .map(([, text]) => text ?? '')
    .toSorted();
}

function isWrittenWhole(text: string): boolean {
  const written = screen.getByText(text);
  const isWrapping = written.classList.contains('break-words');
  const isCut = written.closest('[class*="truncate"], [class*="line-clamp"]') !== null;
  return isWrapping && !isCut;
}

// @FollowsBlueprint test-component-render
describe('a strip over the page on the lowest phone', () => {
  afterEach(cleanup);

  it('takes its room from the padding over the way back and from the room under the last row', () => {
    const tokens = readFileSync(new URL(TOKENS_FILE, import.meta.url), 'utf8');
    expect(tokens).toMatch(
      /@custom-variant short-phone-with-strip \{\s*@media \(width < 40rem\) and \(height < 38rem\) \{\s*html:has\(\[data-top-strip\]\) & \{/u,
    );
    render(
      <PinnedHeader>
        <BottomActions>
          <button type="button">Add</button>
        </BottomActions>
      </PinnedHeader>,
    );
    const header = screen.getByRole('banner');
    expect(header.classList.contains('short-phone-with-strip:pt-(--top-inset)')).toBe(true);
    const room = header.querySelector('[data-bottom-room]');
    expect(
      room?.classList.contains(
        'short-phone-with-strip:in-data-fits-screen:h-[calc(7.5rem+env(safe-area-inset-bottom))]',
      ),
    ).toBe(true);
  });
});

describe('every pragma screen shows its names whole', () => {
  afterEach(cleanup);

  it('cuts no name in any component but the closed select', () => {
    expect(listComponentsMatching(CUTTING_PATTERN)).toEqual(FILES_CUTTING_A_LONG_TEXT);
  });

  it('cuts free texts only where a tap reads the rest, never a name', () => {
    expect(listTextsCutUntilRead()).toEqual(FREE_TEXTS_CUT_UNTIL_READ);
  });

  it.each(['compact', 'wide'] as const)('keeps an energy of 10 on one line, %s', (size) => {
    render(
      <EnergyMeter
        value={10}
        minimum={1}
        maximum={10}
        label="Energy"
        filledClassName=""
        emptyClassName=""
        size={size}
        onChange={vi.fn()}
      />,
    );
    const { classList } = screen.getByText('10');
    expect(classList.contains('w-[2ch]')).toBe(true);
    expect(classList.contains('shrink-0')).toBe(true);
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
    const name = screen.getByText(LONG_NAME);
    expect(isWrittenWhole(LONG_NAME)).toBe(true);
    expect(within(name).getByText('1/2')).toBeTruthy();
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
    expect(screen.getByText(LONG_NAME).classList.contains('leading-tight')).toBe(true);
  });

  it('writes the title and the artist whole on a vote row', () => {
    render(
      <ul>
        <VoteCatalogRow
          title={LONG_TITLE}
          artist="Mark Ronson feat. Bruno Mars"
          deezerAlbumId={null}
          sourceTracks={[]}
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
        pinnedArea={null}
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

// @FollowsBlueprint test-component-render
describe('every free text drawn in a row', () => {
  const restore: (() => void)[] = [];

  afterEach(() => {
    cleanup();
    for (const undo of restore.splice(0)) undo();
  });

  const GEAR_ITEM = {
    id: 'gear-1',
    label: 'Clavier Nord',
    status: 'have',
    memberId: null,
    position: 0,
    model: LONG_NOTE,
    stageObject: null,
    isInstalled: false,
  } as const;

  const GEAR_CARD = {
    cableMetres: null,
    members: [],
    venueName: 'Le Petit Bain',
    onSelect: vi.fn(),
    onShowWholeList: vi.fn(),
    onHoldingChange: vi.fn(),
    onInstalledChange: vi.fn(),
    onEdit: vi.fn(),
  } as const;

  const ROWS = [
    {
      row: 'the note of a sketch clip',
      name: 'Note',
      draw: () => (
        <SketchClipSheet
          passage={{
            title: 'Teardrop',
            detail: '0:45 → 1:05',
            note: LONG_NOTE,
            youtubeVideoId: 'u7K72X4eo_s',
            startSeconds: 45,
            endSeconds: 65,
          }}
          onRemove={vi.fn()}
          onClose={vi.fn()}
        />
      ),
    },
    {
      row: 'the model on the card of a gear item',
      name: 'Clavier Nord',
      draw: () => (
        <StageItemCard
          {...GEAR_CARD}
          item={{ ...GEAR_ITEM, placement: null, note: null }}
          connectedItems={[]}
        />
      ),
    },
    {
      row: 'the model of an item connected to a gear item',
      name: 'Clavier Nord',
      draw: () => (
        <StageItemCard
          {...GEAR_CARD}
          item={{
            ...GEAR_ITEM,
            id: 'gear-2',
            label: 'DI',
            model: null,
            placement: null,
            note: null,
          }}
          connectedItems={[GEAR_ITEM]}
        />
      ),
    },
    {
      row: 'an inspiration',
      name: 'Note',
      draw: () => (
        <InspirationCard
          card={{
            id: 'inspiration-1',
            title: 'Teardrop',
            deezerAlbumId: null,
            artist: 'Massive Attack',
            rangeLabel: '0:45 → 1:05',
            detailLabel: 'Massive Attack · 0:45 → 1:05',
            note: LONG_NOTE,
            authorName: 'Hugo',
            sketchCount: 0,
          }}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      ),
    },
    {
      row: 'a transition of the setlist',
      name: 'Transition comment',
      draw: () => (
        <TransitionStrip
          view={{ kind: 'covered', carriers: [] }}
          note={LONG_NOTE}
          onOpenNote={vi.fn()}
        />
      ),
    },
    {
      row: 'an item of gear',
      name: 'Clavier Nord',
      draw: () => (
        <StageGearRow
          item={GEAR_ITEM}
          members={[]}
          venueName="Le Petit Bain"
          onSelect={vi.fn()}
          onHoldingChange={vi.fn()}
          onInstalledChange={vi.fn()}
        />
      ),
    },
    {
      row: 'a channel of the stage',
      name: 'Micro voix',
      draw: () => (
        <StageChannelList
          rows={[
            {
              channel: '1',
              kind: 'input',
              label: 'Micro voix',
              model: LONG_NOTE,
              itemId: 'gear-1',
            },
          ]}
          note={null}
          onSelect={vi.fn()}
        />
      ),
    },
  ];

  it.each(ROWS)('keeps $row on two lines, and opens it whole', ({ name, draw }) => {
    restore.push(stubLayout({ clientHeight: 40, scrollHeight: 900 }));
    render(draw());
    const written = [...document.querySelectorAll('p')].find(
      ({ textContent }) => textContent === LONG_NOTE,
    );
    expect(written?.classList.contains('line-clamp-2')).toBe(true);
    const opener = screen.getByRole('button', { name: `Read it all: ${name}` });
    expect(opener.parentElement?.closest('button')).toBeNull();
    fireEvent.click(opener);
    const viewer = screen.getByRole('dialog', { name });
    expect(viewer.querySelector('[data-text-viewer]')?.textContent).toBe(LONG_NOTE);
  });
});

// @FollowsBlueprint test-component-render
describe('every sheet and page that would outgrow the screen', () => {
  afterEach(() => {
    cleanup();
    document.head.querySelector('[data-sheet-rule]')?.remove();
  });

  it('slides sideways nothing but one row of the same elements, or a chart in its viewer', () => {
    expect(listComponentsMatching(SIDEWAYS_SCROLL_PATTERN)).toEqual(FILES_SLIDING_ONE_LIST);
  });

  it('lets the text field of a sheet give way, and holds every field beside it', () => {
    const rule = SHEET_FIELD_RULE.exec(
      readFileSync(`${import.meta.dirname}/${TOKENS_FILE}`, 'utf8'),
    )?.[0];
    if (rule === undefined) throw new Error('the tokens carry no rule for the field of a sheet');
    const style = document.createElement('style');
    style.dataset.sheetRule = '';
    style.textContent = rule;
    document.head.append(style);
    render(
      <Sheet title="Note" label="Note" onClose={vi.fn()}>
        <div data-testid="panel">
          <p>Seven Nation Army</p>
          <div data-testid="field">
            <label htmlFor="note">Notes</label>
            <AutoGrowTextarea id="note" defaultValue={LONG_NOTE} />
          </div>
        </div>
      </Sheet>,
    );
    for (const holder of [screen.getByTestId('panel'), screen.getByTestId('field')]) {
      expect(getComputedStyle(holder).display).toBe('flex');
      expect(getComputedStyle(holder).flexDirection).toBe('column');
      expect(getComputedStyle(holder).minHeight).toBe('92px');
      expect(getComputedStyle(holder).flexShrink).not.toBe('0');
    }
    expect(getComputedStyle(screen.getByText('Seven Nation Army')).flexShrink).toBe('0');
    const field = screen.getByRole('textbox');
    expect(getComputedStyle(field).flexShrink).not.toBe('0');
    expect(field.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('breaks a word longer than its line on every page, so none is pushed sideways', () => {
    const tokens = readFileSync(`${import.meta.dirname}/${TOKENS_FILE}`, 'utf8');
    expect(BODY_RULE.exec(tokens)?.[0]).toContain('overflow-wrap: break-word;');
  });

  it('scrolls the bars of each kanban column, and nothing around them', () => {
    render(
      <BarsKanban
        statuses={['lead', 'played']}
        cardsByStatus={{
          lead: [
            {
              id: 'bar-1',
              name: 'Le Klub',
              city: 'Paris',
              capacity: 280,
              contactName: null,
              ownerName: null,
              moodLabel: null,
            },
          ],
          played: [],
        }}
        statusLabel={(status) => status}
        onSelect={vi.fn()}
        onMoveToStatus={vi.fn()}
      />,
    );
    const column = screen.getByRole('region', { name: 'lead' });
    const bars = within(column).getByRole('list');
    expect(bars.classList.contains('overflow-y-auto')).toBe(true);
    expect(within(bars).getAllByRole('listitem')).toHaveLength(1);
    expect(bars.contains(within(column).getByRole('heading'))).toBe(false);
    expect(column.classList.contains('min-h-0')).toBe(true);
  });
});
