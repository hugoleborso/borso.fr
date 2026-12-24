/** @Feature setlists */

import { type Lineup, resolveLineup } from '@domain/lineup.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isTakesTab,
  SONG_VIEW_TABS,
  type SongEntryTab,
} from '../../routes/catalog/song-view-tab.core';
import type { SongRecord } from '../../lib/queries/songs.queries';
import {
  selectHeldInstrumentIds,
  type SignedInMemberLike,
} from '../../routes/catalog/opening-chart.core';
import type { SetlistEntryPatch } from '../../lib/queries/setlist-entries.queries';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { AlbumCover } from '../atoms/AlbumCover';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { InlineLineupEditor, type InlineLineupInstrument } from '../molecules/InlineLineupEditor';
import { useLatestTextSave } from '../molecules/latest-text-save.hook';
import { isAnyTextSaveRefused, selectTextSaveDisplay } from '../molecules/latest-text-save.utils';
import {
  formValuesToLineup,
  isLineupStaffed,
  selectLineupSaveTarget,
  toLineupPayload,
} from '../molecules/lineup-editor.core';
import { SetlistEntryEnergyField } from '../molecules/SetlistEntryEnergyField';
import { SetlistEntryKeyCapoFields } from '../molecules/SetlistEntryKeyCapoFields';
import { SetlistEntryNotesField } from '../molecules/SetlistEntryNotesField';
import { useSetlistEntryForm } from '../molecules/setlist-entry-form.hook';
import { Sheet } from '../molecules/Sheet';
import { SongViewTabs } from '../molecules/SongViewTabs';
import { formatDuration } from '../molecules/song-duration.utils';
import { TextSaveStatus } from '../molecules/TextSaveStatus';
import { SongChartPreviews } from './SongChartPreviews';
import { SongTakes } from './SongTakes';
import { TakeUploadAction } from './TakeUploadAction';
import {
  describeEntryLineup,
  type EntryLineupMember,
  toggleTonightInstrument,
} from './entry-lineup-change.core';

export type EntrySheetFocus = 'info' | 'lineup';

export interface EntrySheetEntry {
  readonly id: string;
  readonly songId: string;
  readonly keyOverride: string | null;
  readonly capo: number | null;
  readonly energy: number | null;
  readonly notes: string;
  readonly lineupOverride: Lineup | null;
}

export interface EntrySheetSong {
  readonly title: string;
  readonly artist: string;
  readonly deezerAlbumId: string | null;
  readonly durationSeconds: number | null;
  readonly baseEnergy: number | null;
  readonly defaultLineup: Lineup;
  readonly charts: SongRecord['charts'];
}

export interface EntrySheetInstrument extends InlineLineupInstrument {
  readonly position: number;
}

export interface SetlistEntrySheetProps {
  readonly setlistId: string;
  readonly entry: EntrySheetEntry;
  readonly song: EntrySheetSong;
  readonly position: number;
  readonly songCount: number;
  readonly members: readonly EntryLineupMember[];
  readonly instruments: readonly EntrySheetInstrument[];
  readonly focus: EntrySheetFocus;
  readonly signedInMember: SignedInMemberLike | null | undefined;
  readonly onSave: (entryId: string, patch: SetlistEntryPatch) => Promise<unknown>;
  readonly onUpdate: (entryId: string, patch: SetlistEntryPatch) => void;
  readonly onSaveSongLineup: (lineup: Record<string, string[]>) => void;
  readonly onRecordTake: () => void;
  readonly failure: string | null;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-form
export function SetlistEntrySheet(props: SetlistEntrySheetProps): JSX.Element {
  const { t } = useTranslation();
  const { entry, song } = props;
  const [hasTypedNote, setHasTypedNote] = useState(false);
  const [tab, setTab] = useState<SongEntryTab>(props.focus);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);
  const [isBuildingSongLineup] = useState(() => !isLineupStaffed(song.defaultLineup));
  const form = useSetlistEntryForm({
    keyOverride: entry.keyOverride ?? '',
    capo: entry.capo === null ? '' : String(entry.capo),
    notes: entry.notes,
  });
  const notesSave = useLatestTextSave({
    savedText: entry.notes,
    save: (text) =>
      props.onSave(entry.id, { notes: text }).catch((error: unknown) => {
        reportEntryNoteSaveFailed(props.setlistId);
        throw error;
      }),
    onSaved: ({ isSuperseded }) => {
      recordProductEvent('entry_note_saved');
      if (isSuperseded) recordProductEvent('entry_note_save_superseded');
    },
  });
  const keySave = useLatestTextSave({
    savedText: entry.keyOverride ?? '',
    save: (text) => props.onSave(entry.id, { keyOverride: text.length === 0 ? null : text }),
  });
  const capoSave = useLatestTextSave({
    savedText: entry.capo === null ? '' : String(entry.capo),
    save: (text) => props.onSave(entry.id, { capo: text === '' ? null : Number(text) }),
  });
  const lineupRows = describeEntryLineup({
    songDefaultLineup: song.defaultLineup,
    lineupOverride: entry.lineupOverride,
    members: props.members,
    instruments: props.instruments,
  });

  const isKeyOrCapoRefused = isAnyTextSaveRefused([keySave.status, capoSave.status]);
  const failure = isKeyOrCapoRefused ? t('setlist.failure.update') : props.failure;

  const flushSaves = (): void => {
    notesSave.flush();
    keySave.flush();
    capoSave.flush();
  };
  const close = (): void => {
    flushSaves();
    props.onClose();
  };
  const recordTake = (): void => {
    flushSaves();
    props.onRecordTake();
  };
  const toggleInstrument = (memberId: string, instrumentId: string): void => {
    const edited = formValuesToLineup(toggleTonightInstrument(lineupRows, memberId, instrumentId));
    const saveTo = {
      'song-default': () => {
        props.onSaveSongLineup(toLineupPayload(edited));
        if (entry.lineupOverride !== null) props.onUpdate(entry.id, { lineupOverride: null });
      },
      'entry-override': () => props.onUpdate(entry.id, { lineupOverride: toLineupPayload(edited) }),
      'entry-cleared': () => props.onUpdate(entry.id, { lineupOverride: null }),
    } as const;
    saveTo[selectLineupSaveTarget(isBuildingSongLineup, edited)]();
  };
  const isUploadOffered = isTakesTab(tab);
  const lengthLabel = song.durationSeconds === null ? null : formatDuration(song.durationSeconds);

  return (
    <Sheet
      title={
        <span className="flex items-center gap-3">
          <AlbumCover title={song.title} deezerAlbumId={song.deezerAlbumId} size="sheet" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="break-words">{song.title}</span>
            <span className="break-words font-sans text-meta text-ink-soft">
              {lengthLabel === null ? song.artist : `${song.artist} · ${lengthLabel}`}
            </span>
            <span className="font-sans text-label text-ink-soft">
              {t('setlist.entryPosition', { position: props.position, count: props.songCount })}
            </span>
          </span>
        </span>
      }
      label={song.title}
      isTitleARecordName
      subheader={
        <SongViewTabs tabs={SONG_VIEW_TABS} value={tab} takeCount={null} onChange={setTab} />
      }
      onClose={close}
      failure={failure}
      isFooterHiddenWhileTyping
      footer={
        <>
          {isUploadOffered ? (
            <TakeUploadAction songId={entry.songId} songTitle={song.title} />
          ) : null}
          <ButtonLink variant="secondary" icon="song" to={`/catalog/${entry.songId}`}>
            {t('setlist.openSong')}
          </ButtonLink>
          <Button variant="primary" icon="mic" onClick={recordTake}>
            {t('setlist.recordTake')}
          </Button>
        </>
      }
    >
      <div
        role="tabpanel"
        tabIndex={-1}
        data-sheet-focus={props.focus === 'lineup' ? undefined : true}
        className="flex min-h-0 flex-col gap-4 outline-hidden"
      >
        {
          {
            info: (
              <>
                <SetlistEntryKeyCapoFields
                  form={form}
                  onKeyType={keySave.type}
                  onCapoType={capoSave.type}
                />
                <div className="flex min-h-11 items-center gap-3">
                  <span className="text-meta text-ink-soft">{t('setlist.energy')}</span>
                  <SetlistEntryEnergyField
                    entryEnergy={entry.energy}
                    songEnergy={song.baseEnergy}
                    size="wide"
                    onPublish={(level) => props.onUpdate(entry.id, { energy: level })}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <SetlistEntryNotesField
                    form={form}
                    isFocusedOnOpen={false}
                    onType={(text) => {
                      setHasTypedNote(true);
                      notesSave.type(text);
                    }}
                  />
                  <TextSaveStatus
                    display={selectTextSaveDisplay(notesSave.status, hasTypedNote)}
                    onRetry={notesSave.flush}
                  />
                </div>
              </>
            ),
            lineup: (
              <InlineLineupEditor
                rows={lineupRows}
                instruments={props.instruments}
                isOverridingSong={lineupRows.some((row) => row.isChangedTonight)}
                isFocusedOnOpen={props.focus === 'lineup'}
                onToggle={toggleInstrument}
                onUseSongLineup={() => props.onUpdate(entry.id, { lineupOverride: null })}
              />
            ),
            chords: (
              <SongChartPreviews
                charts={song.charts}
                instruments={props.instruments}
                heldInstrumentIds={selectHeldInstrumentIds(
                  resolveLineup(song.defaultLineup, entry.lineupOverride),
                  props.signedInMember,
                )}
                surface="setlist-sheet"
                previewClassName="h-52"
              />
            ),
            takes: (
              <SongTakes
                songId={entry.songId}
                songTitle={song.title}
                selectedTakeId={selectedTakeId}
                onSelectTake={setSelectedTakeId}
                isMovedByPage={false}
              />
            ),
          }[tab]
        }
      </div>
    </Sheet>
  );
}
