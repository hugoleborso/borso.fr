// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { PageTitle } from './components/atoms/PageTitle';
import { RecordName } from './components/atoms/RecordName';
import { RecordNameWithFact } from './components/atoms/RecordNameWithFact';
import { ConfirmDialog } from './components/molecules/ConfirmDialog';
import { PageHeader } from './components/molecules/PageHeader';
import { sheetVariants } from './components/molecules/sheet.variants';
import { TaskForm } from './components/organisms/TaskForm';

const LOW_PHONE_CLASS_PATTERN = /\blow-phone(?:-with-strip)?:([^\s'"`]+)/g;
const ROOM_GIVING_CLASS_PATTERN =
  /^(?:\[&_h1\]:)?(-?m[tblxy]?-|p[tblxy]?-|gap(-[xy])?-|leading-|text-(heading|title|body|meta|label)$|tracking-|shrink-0$|max-h-|h-11$|min-h-0$|min-h-11$|min-h-34$|min-h-19$|size-1[14]$|not-sr-only$)/;
const LINE_SHARING_CLASS_PATTERN =
  /^(flex|flex-wrap|grid|grid-cols-\[minmax\(0,1fr\)_auto\]|col-span-full|col-start-2|row-start-1|min-w-0|flex-auto|flex-\[[\d_.]+rem\]|items-baseline|self-baseline|self-center|items-center|flex-row|w-auto|contents|basis-(full|24)|order-[12]|max-w-(max|full)|whitespace-pre|overflow-hidden|break-all)$/;
const NAME_CUTTING_CLASS_PATTERN = /^(line-clamp-[123]|truncate)$/;
const FILES_CUTTING_A_NAME = [
  './components/molecules/BackLink.tsx',
  './components/molecules/PageHeader.tsx',
  './components/organisms/SessionSetlistPreview.tsx',
  './routes/sessions/PracticeModePage.tsx',
];
const WRITTEN_NAME_PATTERN =
  /(?<=[>}]\s*)\{((?:[\w?]+\.)+label|(?:[\w?]+\.)*(?:title|name|artist|venue|\w+(?:Name|Title|Artist|Venue)))(?: \?\? [^}]+)?\}(?=\s*[<{])/g;
const NAMES_OUTSIDE_A_LIST_OF_RECORDS = [
  './components/atoms/RoundAction.tsx props.label',
  './components/atoms/Select.tsx option.label',
  './components/molecules/DeezerTrackTakenNotice.tsx songTitle',
  './components/molecules/FilterPillGroup.tsx option.label',
  './components/molecules/FlameHero.tsx title',
  './components/molecules/InstallCommandBlock.tsx props.label',
  './components/molecules/JokersCard.tsx pip.weekdayName',
  './components/molecules/JokersCard.tsx title',
  './components/molecules/Menu.tsx item.label',
  './components/molecules/SectionTabs.tsx tab.label',
  './components/molecules/SegmentedChoice.tsx option.label',
  './components/molecules/Sheet.tsx title',
  './components/molecules/SketchClipBlock.tsx clip.title',
  './components/organisms/AppShell.tsx signedInName',
  './components/organisms/ConcertSignUpSheet.tsx title',
  './components/organisms/ConcertTicket.tsx prize.label',
  './components/organisms/ConcertTicket.tsx venue',
  './components/organisms/FreeSlotsPanel.tsx title',
  './components/organisms/PracticeCurrentSong.tsx props.artist',
  './components/organisms/RecordingSheet.tsx songTitle',
  './components/organisms/RegistrationFollowUpSheet.tsx field.state.value.artist',
  './components/organisms/RegistrationFollowUpSheet.tsx field.state.value.title',
  './components/organisms/RegistrationFollowUpSheet.tsx title',
  './components/organisms/SceneTransitionPreview.tsx nextTitle',
  './components/organisms/SketchTimeline.tsx tick.label',
  './components/organisms/SongDetailHeader.tsx song.artist',
  './components/organisms/SongSearch.tsx hit.artist',
  './components/organisms/SongSearch.tsx hit.title',
  './components/organisms/SongSourceTracks.tsx title',
  './components/organisms/SongSourceTracksField.tsx title',
  './components/organisms/StageItemCard.tsx item.label',
  './components/organisms/StageItemCard.tsx name',
  './components/organisms/TransitionCommentModal.tsx songATitle',
  './components/organisms/TransitionCommentModal.tsx songBTitle',
  './components/organisms/VisitorQrCodeAction.tsx title',
];
const LONG_NAME = 'Set principal avec une fin ouverte puis une reprise avec un.';
const LONGEST_WHOLE_NAME = LONG_NAME.slice(0, 48);
const CUT_PATTERN = /\b(line-clamp|truncate)/;
const CUT_ON_A_LOW_PHONE_LITERAL_PATTERN =
  /['"`][^'"`\n]*low-phone(?:-with-strip)?:(?:line-clamp-\d|truncate)/g;
const CUT_OF_AN_EXTREME_NAME_PATTERN =
  /(?:(?:isExtremeName|hasExtremeName)\([\w.]+\)|isSubtitleCut|isTitleOnOneLine) &&\s*$|const LOW_PHONE_CUT_CLASS = $/;
const SENTENCE_SHOWN_AS_A_NAME_PATTERN = /<RecordName\s+name=\{t\([\s\S]*?\)\}\s*(\w*)/g;
const HIDING_PATTERN = /sr-only|hidden/;
const HEIGHT_LIMITED_FILES = [
  './components/molecules/sheet.variants.ts',
  './components/organisms/InspirationForm.tsx',
  './components/organisms/PracticeTakes.tsx',
  './components/organisms/SongDetail.tsx',
  './components/organisms/SongDetailHeader.tsx',
  './components/organisms/YoutubePassagePlayer.tsx',
];
const TIGHT_HEADER_FILES = [
  './components/organisms/AccountSettings.tsx',
  './components/organisms/SessionDetail.tsx',
  './components/organisms/SongDetailHeader.tsx',
  './components/organisms/SongEditHeader.tsx',
  './routes/compos/SketchPage.tsx',
  './routes/home/HomePage.tsx',
  './routes/members/MembersPage.tsx',
  './routes/sessions/SessionsPage.tsx',
  './routes/setlists/SetlistVotePage.tsx',
];
const TIGHT_LIST_FILES = [
  './components/molecules/TaskRow.tsx',
  './components/organisms/TaskList.tsx',
  './components/organisms/VoteClosePanel.tsx',
  './components/organisms/VoteProposalRow.tsx',
  './components/organisms/VoteTally.tsx',
];
const PUBLIC_LANDING_FILES = [
  './components/atoms/PreviewImage.tsx',
  './components/organisms/ConcertTicket.tsx',
  './routes/concerts/ConcertsLandingPage.tsx',
];
const LOW_PHONE_VARIANT =
  /@custom-variant low-phone \{\s*@media \(width < 40rem\) and \(height < 38rem\) \{\s*@slot;\s*\}\s*\}/;

const SOURCE_MODULES = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}']);
const SOURCES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.keys(SOURCE_MODULES).map((file) => [
    file,
    readFileSync(`${import.meta.dirname}/${file}`, 'utf8'),
  ]),
);

function listLowPhoneClasses(file: string): string[] {
  const source = SOURCES[file];
  if (source === undefined) throw new Error(`${file} is not a source file`);
  return [...source.matchAll(LOW_PHONE_CLASS_PATTERN)].map(([, utility]) => utility ?? '');
}

// @FollowsBlueprint test-component-render
describe('screens in Safari on a small phone', () => {
  afterEach(() => {
    cleanup();
  });

  it('gives the page the room of its header, on every page that was too tall', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Compte" isTightOnLowPhone>
          <p>Profil</p>
        </PageHeader>
      </MemoryRouter>,
    );
    const header = screen.getByRole('banner');
    expect(header.classList.contains('low-phone:pt-(--top-inset)')).toBe(true);
    expect(header.classList.contains('low-phone:pb-1')).toBe(true);
    expect(
      screen.getByRole('heading', { level: 1 }).classList.contains('low-phone:text-heading'),
    ).toBe(true);
    const tightFiles = Object.keys(SOURCES)
      .filter((file) => /\n\s+isTightOnLowPhone\n/.test(SOURCES[file] ?? ''))
      .toSorted();
    expect(tightFiles).toEqual(TIGHT_HEADER_FILES);
  });

  it('keeps room for the accent of the home title under the top of the window', () => {
    expect(listLowPhoneClasses('./routes/home/HomePage.tsx')).toContain(
      'pt-[calc(0.25rem+var(--top-inset))]',
    );
  });

  it('lets a sheet use the whole height before it scrolls', () => {
    expect(sheetVariants({ size: 'sheet' })).toContain('low-phone:max-h-[calc(100dvh-0.5rem)]');
  });

  it.each(TIGHT_LIST_FILES)('tightens the rows of %s, so two of them show whole', (file) => {
    expect(listLowPhoneClasses(file)).not.toEqual([]);
  });

  it('gives the room by spacing, title size and frame height, never by hiding', () => {
    const utilities = Object.keys(SOURCES).flatMap(listLowPhoneClasses);
    const allowed = [
      ROOM_GIVING_CLASS_PATTERN,
      LINE_SHARING_CLASS_PATTERN,
      NAME_CUTTING_CLASS_PATTERN,
    ];
    expect(utilities).not.toEqual([]);
    expect(
      utilities.filter((utility) => !allowed.some((pattern) => pattern.test(utility))),
    ).toEqual([]);
  });

  it('cuts a name only where its whole text is kept as a title', () => {
    const cuttingFiles = Object.keys(SOURCES)
      .filter((file) =>
        listLowPhoneClasses(file).some((utility) => NAME_CUTTING_CLASS_PATTERN.test(utility)),
      )
      .toSorted();
    expect(cuttingFiles).toEqual(FILES_CUTTING_A_NAME);
    for (const file of cuttingFiles) expect(SOURCES[file]).toMatch(/title=\{|<RecordName/);
  });

  it.each([
    ['one', 'line-clamp-1'],
    ['two', 'line-clamp-2'],
    ['three', 'line-clamp-3'],
  ] as const)(
    'cuts a name past 48 characters to %s on every screen, and keeps it as a title',
    (lines, cut) => {
      render(<RecordName name={LONG_NAME} keptLines={lines} />);
      expect(screen.getByTitle(LONG_NAME).classList.contains(cut)).toBe(true);
    },
  );

  it('leaves the one record of a page or a sheet whole on a computer', () => {
    render(<RecordName name={LONG_NAME} isInList={false} />);
    const { classList } = screen.getByTitle(LONG_NAME);
    expect(classList.contains('max-sm:compact-screen:line-clamp-2')).toBe(true);
    expect(classList.contains('line-clamp-2')).toBe(false);
  });

  it('never cuts a short name for the date written before it', () => {
    const line = `sam. 2 janv. · ${'v'.repeat(48)}`;
    render(<RecordName name={line} />);
    expect(screen.getByTitle(line).className).not.toContain('line-clamp');
  });

  it('never cuts a name of 48 characters or fewer, at any height', () => {
    const { container } = render(
      <MemoryRouter>
        <RecordName name={LONGEST_WHOLE_NAME} keptLines="one" />
        <RecordNameWithFact name={LONGEST_WHOLE_NAME} fact="16 songs" />
        <PageTitle title={LONGEST_WHOLE_NAME} />
        <PageHeader
          title={LONGEST_WHOLE_NAME}
          subtitle={`${LONGEST_WHOLE_NAME} · ${LONGEST_WHOLE_NAME}`}
          back={{ to: '/band', label: LONGEST_WHOLE_NAME }}
        />
        <PageHeader
          title="Compte"
          back={{ to: '/band', label: `Concert · ${LONGEST_WHOLE_NAME}` }}
        />
      </MemoryRouter>,
    );
    const cutClasses = [...container.querySelectorAll('[class]')]
      .map((element) => element.className)
      .filter((className) => CUT_PATTERN.test(className));
    expect(cutClasses).toEqual([]);
  });

  it('judges the names of a sentence, never the length of the sentence', () => {
    const wish = `Would love to hear ${LONGEST_WHOLE_NAME} by ${LONGEST_WHOLE_NAME}`;
    const wishOfExtreme = `Would love to hear ${LONG_NAME}`;
    render(
      <>
        <RecordName name={wish} namesInSentence={[LONGEST_WHOLE_NAME, LONGEST_WHOLE_NAME]} />
        <RecordName name={wishOfExtreme} namesInSentence={[LONG_NAME]} />
      </>,
    );
    expect(screen.getByTitle(wish).className).not.toContain('line-clamp');
    expect(screen.getByTitle(wishOfExtreme).className).toContain('line-clamp');
  });

  it('names the records of every sentence it may cut', () => {
    const sentences = Object.entries(SOURCES).flatMap(([file, source]) =>
      [...source.matchAll(SENTENCE_SHOWN_AS_A_NAME_PATTERN)].map(
        ([, nextProperty]) => `${file} ${nextProperty}`,
      ),
    );
    expect(sentences).toHaveLength(4);
    expect(sentences.filter((sentence) => !sentence.endsWith(' namesInSentence'))).toEqual([]);
  });

  it('cuts on a low phone only behind the rule of 48 characters', () => {
    const unguarded = Object.entries(SOURCES).flatMap(([file, source]) =>
      [...source.matchAll(CUT_ON_A_LOW_PHONE_LITERAL_PATTERN)]
        .filter(({ index }) => !CUT_OF_AN_EXTREME_NAME_PATTERN.test(source.slice(0, index)))
        .map(([literal]) => `${file} ${literal}`),
    );
    expect(unguarded).toEqual([]);
    const preview = SOURCES['./components/organisms/SessionSetlistPreview.tsx'] ?? '';
    expect(preview.match(/isExtremeName\([\w.]+\) && LOW_PHONE_CUT_CLASS/g)).toHaveLength(2);
    expect(preview.match(/LOW_PHONE_CUT_CLASS/g)).toHaveLength(3);
  });

  it('gives each text of a guest the whole width on a low phone, under the name and the button', () => {
    const classes = listLowPhoneClasses('./components/organisms/ConcertRegistrationsCard.tsx');
    expect(classes.filter((utility) => utility === 'col-span-full')).toHaveLength(3);
  });

  it('cuts the title of a page past 48 characters on any phone, and shortens the song of a task', () => {
    render(<PageTitle title={LONG_NAME} />);
    expect(
      screen.getByRole('heading').classList.contains('max-sm:compact-screen:line-clamp-2'),
    ).toBe(true);
    expect(SOURCES['./components/molecules/TaskRow.tsx']).toContain(
      'max-sm:compact-screen:flex-[1_1_5rem]',
    );
  });

  it('cuts the name and never the fact written after it', () => {
    render(<RecordNameWithFact name={LONG_NAME} fact="16 songs" />);
    expect(screen.getByText(LONG_NAME).classList.contains('line-clamp-1')).toBe(true);
    const fact = screen.getByText(/16 songs/);
    expect(fact.classList.contains('low-phone:shrink-0')).toBe(true);
    expect(fact.closest('[class*="line-clamp"]')).toBeNull();
  });

  it('cuts the name of a record in every list, whichever component draws the row', () => {
    const uncutNames = Object.entries(SOURCES).flatMap(([file, source]) =>
      [...source.matchAll(WRITTEN_NAME_PATTERN)]
        .filter(({ 1: name, index }) => {
          const openingTag = source.slice(source.lastIndexOf('<', index), index);
          return !openingTag.includes(`title={${name}}`);
        })
        .map(([, name]) => `${file} ${name}`),
    );
    expect([...new Set(uncutNames)].toSorted()).toEqual(NAMES_OUTSIDE_A_LIST_OF_RECORDS);
  });

  it('puts the back link and a short title on one line while a banner shows', () => {
    render(
      <MemoryRouter>
        <PageHeader back={{ to: '/band', label: 'Groupe' }} title="Compte" />
      </MemoryRouter>,
    );
    const header = screen.getByRole('banner');
    expect(header.classList.contains('low-phone-with-strip:flex')).toBe(true);
    expect(header.classList.contains('low-phone-with-strip:items-baseline')).toBe(true);
    const backLink = within(header).getByRole('link', { name: 'Groupe' });
    expect(backLink.parentElement).toBe(header);
    expect(backLink.classList.contains('low-phone-with-strip:self-baseline')).toBe(true);
    expect(within(backLink).getByTitle('Groupe').classList.contains('items-baseline')).toBe(true);
    let group = within(header).getByRole('heading', { level: 1 }).parentElement;
    while (group !== null && group !== header) {
      expect(group.classList.contains('low-phone-with-strip:contents')).toBe(true);
      group = group.parentElement;
    }
  });

  it('leaves a long title on lines of its own', () => {
    render(
      <MemoryRouter>
        <PageHeader back={{ to: '/band', label: 'Groupe' }} title={LONG_NAME} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('banner').classList.contains('low-phone-with-strip:flex')).toBe(false);
  });

  it('shows the four labels of a task at every height', () => {
    render(
      <TaskForm
        draftKey="new"
        values={{
          title: '',
          notes: '',
          status: 'todo',
          assigneeId: null,
          songId: null,
          sessionId: null,
          dueDate: '',
        }}
        isEditing={false}
        members={[]}
        songs={[]}
        sessions={[]}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    for (const label of ['Status', 'Song', 'Session']) {
      expect(screen.getByText(label).className).not.toMatch(HIDING_PATTERN);
    }
    const [stacked, inline] = screen.getAllByText('Assignee');
    expect(stacked?.className).toContain('[@media(height<41rem)]:hidden');
    expect(inline?.className).toContain('[@media(height<41rem)]:flex');
  });

  it('cuts a question that is too long and keeps all of it to be read', () => {
    render(
      <ConfirmDialog
        question={LONG_NAME}
        confirmLabel="Retirer"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    const question = screen.getByText(LONG_NAME);
    expect(question.classList.contains('line-clamp-6')).toBe(true);
    expect(question.getAttribute('title')).toBe(LONG_NAME);
  });

  it('keeps the title of the takes of a rehearsal on the screen', () => {
    expect(listLowPhoneClasses('./components/organisms/PracticeTakes.tsx')).toContain(
      'not-sr-only',
    );
  });

  it('keeps each card of the account clear of the banner, and the alerts from scrolling', () => {
    expect(listLowPhoneClasses('./components/organisms/AccountSettings.tsx')).toContain('pt-1.5');
    expect(SOURCES['./components/organisms/NotificationSettings.tsx']).not.toMatch(/overflow-/);
  });

  it('sets a height only on a sheet, a note, a list of takes, a chord preview, a song cover and a video, never on a button or a link', () => {
    const limitedFiles = Object.keys(SOURCES)
      .filter((file) =>
        listLowPhoneClasses(file).some((utility) => /^(min-|max-)?(h|size)-/.test(utility)),
      )
      .toSorted();
    expect(limitedFiles).toEqual(HEIGHT_LIMITED_FILES);
  });

  it('changes nothing at 375 by 667 or on a computer', () => {
    expect(readFileSync(`${import.meta.dirname}/styles/tokens.css`, 'utf8')).toMatch(
      LOW_PHONE_VARIANT,
    );
  });

  it.each(PUBLIC_LANDING_FILES)('leaves %s of the public landing as it was', (file) => {
    expect(listLowPhoneClasses(file)).toEqual([]);
  });
});
