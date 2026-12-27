/** @Feature setlists */

import type { CoverTile } from '@domain/source-track.core';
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
import { recordProductEvent } from '../../observability/product-event.adapter';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { RecordName } from '../atoms/RecordName';
import { InlineLineupEditor, type InlineLineupInstrument } from '../molecules/InlineLineupEditor';
import { useLatestTextSave } from '../molecules/latest-text-save.hook';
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
import { SongCover } from '../molecules/SongCover';
import { nameTextSeen } from '../../lib/form-values.utils';
import { useEntryNoteSave } from './entry-note-save.hook';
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
  readonly sourceTracks: readonly CoverTile[];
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
  readonly onClose: () => void;
}

function readKey(text: string): string | null {
  return text === '' ? null : text;
}

function readCapo(text: string): number | null {
  return text === '' ? null : Number(text);
}

// @FollowsBlueprint organism-form
export function SetlistEntrySheet(props: SetlistEntrySheetProps): JSX.Element {
  const { t } = useTranslation();
  const { entry, song } = props;
  const [tab, setTab] = useState<SongEntryTab>(props.focus);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);
  const [isBuildingSongLineup] = useState(() => !isLineupStaffed(song.defaultLineup));
  const form = useSetlistEntryForm({
    keyOverride: entry.keyOverride ?? '',
    capo: entry.capo === null ? '' : String(entry.capo),
    notes: entry.notes,
  });
  const notesSave = useEntryNoteSave({
    setlistId: props.setlistId,
    entryId: entry.id,
    savedText: entry.notes,
    onSaved: ({ isSuperseded }) => {
      recordProductEvent('entry_note_saved');
      if (isSuperseded) recordProductEvent('entry_note_save_superseded');
    },
  });
  const keySave = useLatestTextSave({
    savedText: entry.keyOverride ?? '',
    save: (text, seenText) =>
      props.onSave(entry.id, {
        keyOverride: readKey(text),
        seen:
          seenText === null
            ? 'as-shown'
            : { keyOverride: nameTextSeen(seenText, entry.keyOverride) },
      }),
  });
  const capoSave = useLatestTextSave({
    savedText: entry.capo === null ? '' : String(entry.capo),
    save: (text, seenText) =>
      props.onSave(entry.id, {
        capo: readCapo(text),
        seen: seenText === null ? 'as-shown' : { capo: readCapo(seenText) },
      }),
  });
  const lineupRows = describeEntryLineup({
    songDefaultLineup: song.defaultLineup,
    lineupOverride: entry.lineupOverride,
    members: props.members,
    instruments: props.instruments,
  });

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
        if (entry.lineupOverride !== null)
          props.onUpdate(entry.id, { lineupOverride: null, seen: 'as-shown' });
      },
      'entry-override': () =>
        props.onUpdate(entry.id, { lineupOverride: toLineupPayload(edited), seen: 'as-shown' }),
      'entry-cleared': () => props.onUpdate(entry.id, { lineupOverride: null, seen: 'as-shown' }),
    } as const;
    saveTo[selectLineupSaveTarget(isBuildingSongLineup, edited)]();
  };
  const isUploadOffered = isTakesTab(tab);
  const lengthLabel = song.durationSeconds === null ? null : formatDuration(song.durationSeconds);

  return (
    <Sheet
      title={
        <span className="flex items-center gap-3">
          <SongCover
            title={song.title}
            deezerAlbumId={song.deezerAlbumId}
            sourceTracks={song.sourceTracks}
            size="sheet"
          />
          <span className="flex min-w-0 flex-col gap-0.5 low-phone:gap-0">
            <RecordName name={song.title} keptLines="one" isInList={false} />
            <RecordName
              name={lengthLabel === null ? song.artist : `${song.artist} · ${lengthLabel}`}
              keptLines="one"
              isInList={false}
              className="font-sans text-meta text-ink-soft low-phone:leading-tight"
            />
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
        className="flex flex-col gap-4 outline-hidden low-phone:-mb-4 low-phone:gap-0"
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
                    onPublish={(level) =>
                      props.onUpdate(entry.id, { energy: level, seen: 'as-shown' })
                    }
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <SetlistEntryNotesField
                    form={form}
                    isFocusedOnOpen={false}
                    onType={notesSave.type}
                  />
                  <TextSaveStatus
                    display={notesSave.display}
                    error={notesSave.error}
                    onRetry={notesSave.retry}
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
                onUseSongLineup={() =>
                  props.onUpdate(entry.id, { lineupOverride: null, seen: 'as-shown' })
                }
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
              />
            ),
          }[tab]
        }
      </div>
    </Sheet>
  );
}
