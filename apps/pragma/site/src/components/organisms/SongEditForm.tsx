/** @Feature songs */

import { useForm } from '@tanstack/react-form';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { SongSearch } from './SongSearch';
import { deriveTonality } from '@domain/tonality.core';
import { convertChordsAboveLyrics } from '../../routes/catalog/chords-above-lyrics.core';
import { SongChartFields, type SongChartCardsUpdate } from './SongChartFields';
import { SongDeleteAction } from './SongDeleteAction';
import { SongExternalLinks } from './SongExternalLinks';
import { SongClassificationFields } from '../molecules/SongClassificationFields';
import { SongLinkAdder } from '../molecules/SongLinkAdder';
import { SongExternalMetadataPanel } from '../molecules/SongExternalMetadataPanel';
import { SongNotesFields } from '../molecules/SongNotesFields';
import type { LineupEditorMember } from '../molecules/lineup-editor.core';
import type { LineupMemberRowInstrument } from '../molecules/LineupMemberRow';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { SongKeyEnergyFields } from '../molecules/SongKeyEnergyFields';
import { SongNameFields } from '../molecules/SongNameFields';
import { SongLineupFields } from '../molecules/SongLineupFields';
import {
  applyExternalIdentityToDraft,
  applyExternalPickToDraft,
  detectProvider,
  type SongDraftState,
} from '../../routes/catalog/song-draft.core';
import { withChartCardChanged } from '../../routes/catalog/song-chart-cards.core';
import {
  isSectionFillingScreen,
  type SongEditSection,
  toggleLineupInstrument,
} from '../../routes/catalog/song-edit-page.core';
import { SongEditHeader } from './SongEditHeader';
import type { TakenDeezerTrack } from '../../lib/queries/song-save-refusal.core';

interface SongEditFormProps {
  readonly isNew: boolean;
  readonly songId: string | undefined;
  readonly defaultValues: SongDraftState;
  readonly section: SongEditSection;
  readonly members: readonly LineupEditorMember[];
  readonly instruments: readonly LineupMemberRowInstrument[];
  readonly onSectionChange: (section: SongEditSection) => void;
  readonly onSubmit: (value: SongDraftState) => Promise<void>;
  readonly onDelete: () => void;
  readonly newLinkUrl: string;
  readonly setNewLinkUrl: (value: string) => void;
  readonly takenTrack: TakenDeezerTrack | null;
}

const SONG_EDIT_FORM_ID = 'song-edit-form';
const FILLING_CLASS = 'min-h-0 flex-1';

// @FollowsBlueprint route-form
export function SongEditForm({
  isNew,
  songId,
  defaultValues,
  section,
  members,
  instruments,
  onSectionChange,
  onSubmit,
  onDelete,
  newLinkUrl,
  setNewLinkUrl,
  takenTrack,
}: SongEditFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      await onSubmit(value);
    },
  });
  const isExistingSong = !isNew && songId !== undefined;

  const updateCharts = (update: SongChartCardsUpdate): void => {
    form.setFieldValue('charts', update(form.getFieldValue('charts')));
  };

  const applyChordproText = (cardId: string, text: string): void => {
    updateCharts((current) => withChartCardChanged(current, cardId, { chordproText: text }));
    const derived = deriveTonality(convertChordsAboveLyrics(text).chordPro);
    const currentStart = form.getFieldValue('tonalityStart');
    const currentEnd = form.getFieldValue('tonalityEnd');
    if (currentStart.length === 0 && derived.start !== null) {
      form.setFieldValue('tonalityStart', derived.start);
    }
    if (currentEnd.length === 0 && derived.end !== null) {
      form.setFieldValue('tonalityEnd', derived.end);
    }
  };

  const addLink = (): void => {
    const trimmed = newLinkUrl.trim();
    if (trimmed.length === 0) return;
    const added = { url: trimmed, provider: detectProvider(trimmed), comment: '' };
    form.setFieldValue('links', [...form.getFieldValue('links'), added]);
    setNewLinkUrl('');
  };

  const removeLink = (index: number): void => {
    const kept = form.getFieldValue('links').filter((_, current) => current !== index);
    form.setFieldValue('links', kept);
  };

  const identityPanel = (
    <>
      <SongSearch
        onPick={(hit) => {
          form.reset(
            isNew
              ? applyExternalPickToDraft(form.state.values, hit)
              : applyExternalIdentityToDraft(form.state.values, hit),
          );
        }}
      />
      <form.Field name="title">
        {(titleField) => (
          <form.Field name="artist">
            {(artistField) => (
              <SongNameFields
                title={titleField.state.value}
                artist={artistField.state.value}
                onTitleChange={titleField.handleChange}
                onTitleBlur={titleField.handleBlur}
                onArtistChange={artistField.handleChange}
                onArtistBlur={artistField.handleBlur}
              />
            )}
          </form.Field>
        )}
      </form.Field>
      <form.Field name="status">
        {(statusField) => (
          <form.Field name="origin">
            {(originField) => (
              <SongClassificationFields
                labelClassName={FIELD_LABEL_CLASS}
                status={statusField.state.value}
                origin={originField.state.value}
                onStatusChange={statusField.handleChange}
                onStatusBlur={statusField.handleBlur}
                onOriginChange={originField.handleChange}
                onOriginBlur={originField.handleBlur}
              />
            )}
          </form.Field>
        )}
      </form.Field>
      {isExistingSong ? <SongDeleteAction onDelete={onDelete} /> : null}
    </>
  );

  const linksPanel = (
    <>
      <SongLinkAdder newLinkUrl={newLinkUrl} setNewLinkUrl={setNewLinkUrl} onAdd={addLink}>
        <form.Field name="links">
          {(field) => <SongExternalLinks links={field.state.value} onRemove={removeLink} />}
        </form.Field>
      </SongLinkAdder>
      <form.Subscribe
        selector={(state) =>
          [
            state.values.album,
            state.values.durationSeconds,
            state.values.deezerTrackId,
            state.values.tags,
            state.values.isrcs,
          ] as const
        }
      >
        {([albumValue, durationValue, deezerTrackIdValue, tagsValue, isrcsValue]) => (
          <SongExternalMetadataPanel
            album={albumValue}
            durationSeconds={durationValue}
            deezerTrackId={deezerTrackIdValue}
            tags={tagsValue}
            isrcs={isrcsValue}
          />
        )}
      </form.Subscribe>
    </>
  );

  const musicPanel = (
    <>
      <form.Subscribe
        selector={(state) =>
          [state.values.tonalityStart, state.values.tonalityEnd, state.values.baseEnergy] as const
        }
      >
        {([tonalityStart, tonalityEnd, baseEnergy]) => (
          <SongKeyEnergyFields
            tonalityStart={tonalityStart}
            tonalityEnd={tonalityEnd}
            baseEnergy={baseEnergy}
            onTonalityStartChange={(value) => form.setFieldValue('tonalityStart', value)}
            onTonalityEndChange={(value) => form.setFieldValue('tonalityEnd', value)}
            onBaseEnergyChange={(value) => form.setFieldValue('baseEnergy', value)}
          />
        )}
      </form.Subscribe>
    </>
  );

  const chordsPanel = (
    <form.Subscribe selector={(state) => state.values.charts}>
      {(charts) => (
        <SongChartFields
          cards={charts}
          instruments={instruments}
          {...(isExistingSong ? { songId } : {})}
          onCardsChange={updateCharts}
          onChordproChange={applyChordproText}
        />
      )}
    </form.Subscribe>
  );

  const notesPanel = (
    <form.Subscribe
      selector={(state) =>
        [state.values.structureNotes, state.values.gimmickNotes, state.values.notes] as const
      }
    >
      {([structureValue, gimmickValue, notesValue]) => (
        <SongNotesFields
          structureNotes={structureValue}
          gimmickNotes={gimmickValue}
          notes={notesValue}
          onStructureChange={(value) => form.setFieldValue('structureNotes', value)}
          onGimmickChange={(value) => form.setFieldValue('gimmickNotes', value)}
          onNotesChange={(value) => form.setFieldValue('notes', value)}
        />
      )}
    </form.Subscribe>
  );

  const lineupPanel = (
    <form.Field name="defaultLineup">
      {(field) => (
        <SongLineupFields
          members={members}
          instruments={instruments}
          lineup={field.state.value}
          onToggle={(memberId, instrumentId) =>
            field.handleChange(toggleLineupInstrument(field.state.value, memberId, instrumentId))
          }
        />
      )}
    </form.Field>
  );

  const isFillingScreen = isSectionFillingScreen(section);
  const panelBySection: Readonly<Record<SongEditSection, JSX.Element>> = {
    identity: identityPanel,
    links: linksPanel,
    music: musicPanel,
    chords: chordsPanel,
    notes: notesPanel,
    lineup: lineupPanel,
  };

  return (
    <section
      data-fits-screen={isFillingScreen ? true : undefined}
      className={composeClassName(
        'flex max-w-3xl flex-col px-4 py-2 low-phone:pb-0 sm:px-9 sm:py-7',
        isFillingScreen ? FILLING_CLASS : null,
      )}
    >
      <form.Subscribe
        selector={(state) =>
          [state.values.artist, state.values.title, state.canSubmit, state.isSubmitting] as const
        }
      >
        {([artistValue, titleValue, canSubmit, isSubmitting]) => (
          <SongEditHeader
            back={
              isExistingSong
                ? { to: `/catalog/${songId}`, label: titleValue }
                : { to: '/catalog', label: t('catalog.backToCatalog') }
            }
            crumb={artistValue.length > 0 ? artistValue : t('catalog.crumb')}
            title={isNew ? t('catalog.newSong') : titleValue}
            formId={SONG_EDIT_FORM_ID}
            isSaveDisabled={!canSubmit || isSubmitting}
            section={section}
            onSectionChange={onSectionChange}
            takenTrack={takenTrack}
          />
        )}
      </form.Subscribe>

      <form
        id={SONG_EDIT_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
        className={composeClassName(
          'flex flex-col gap-2 low-phone:gap-1 sm:gap-3 sm:pt-4',
          isFillingScreen ? FILLING_CLASS : null,
        )}
      >
        {panelBySection[section]}
      </form>
    </section>
  );
}
