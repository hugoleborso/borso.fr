/** @Feature inspirations */

import { INSPIRATION_NOTE_MAX_LENGTH, SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { buildYoutubeSearchUrl, parseYoutubeVideoId } from '@domain/inspiration.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { type JSX, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { useIsOnline } from '../../lib/online-status.hook';
import type { InspirationFieldsShape } from '../../lib/queries/inspirations.queries';
import { useSongSearch } from '../../lib/queries/songs.queries';
import type { PassagePlayerControl } from '../../lib/youtube-player.adapter';
import { AlbumCover } from '../atoms/AlbumCover';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import { Button } from '../atoms/Button';
import { ButtonAnchor } from '../atoms/ButtonAnchor';
import { Icon } from '../atoms/Icon';
import { HintText } from '../atoms/HintText';
import { Input } from '../atoms/Input';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { keepEnterFromSubmitting } from '../atoms/enter-key.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { PassageSecondField } from '../molecules/PassageSecondField';
import { SongActionRow } from '../molecules/PickableSongRow';
import { SectionTabs } from '../molecules/SectionTabs';
import { Sheet } from '../molecules/Sheet';
import {
  applyPickedHit,
  changeTitle,
  INSPIRATION_FORM_REFUSAL_KEY,
  INSPIRATION_FORM_STEPS,
  type InspirationFormRefusal,
  type InspirationFormStep,
  type InspirationFormValues,
  type PickedDeezerHit,
  buildInspirationFields,
  readWholeSeconds,
  selectInspirationFormRefusal,
  shouldSearchDeezerFor,
  STEP_BY_REFUSAL,
} from './inspiration-form.core';
import { describeServiceSearch, selectServiceQuery } from './music-service-search.core';
import { YoutubePassagePlayer } from './YoutubePassagePlayer';

export interface InspirationFormProps {
  readonly isNew: boolean;
  readonly initialValues: InspirationFormValues;
  readonly onSave: (fields: InspirationFieldsShape) => Promise<void>;
  readonly onClose: () => void;
}

const SEARCH_DEBOUNCE_MS = 400;
const FIELD_CLASS = 'flex flex-col gap-1 low-phone-with-strip:gap-0.5 text-meta text-ink-soft';
const SECTION_LABEL_CLASS = 'text-label font-medium tracking-wider text-ink-soft uppercase';

// @FollowsBlueprint organism-form-sharing-the-domain-rule
export function InspirationForm({
  isNew,
  initialValues,
  onSave,
  onClose,
}: InspirationFormProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const [step, setStep] = useState<InspirationFormStep>(isNew ? 'song' : 'passage');
  const [refusal, setRefusal] = useState<InspirationFormRefusal | null>(null);
  const { settledValue: searchedTitle, settleLater } = useSettledValue('', SEARCH_DEBOUNCE_MS);
  const playerControl = useRef<PassagePlayerControl | null>(null);
  const rememberPlayerControl = useCallback((control: PassagePlayerControl) => {
    playerControl.current = control;
  }, []);

  const form = useForm({
    defaultValues: initialValues,
    onSubmit: async ({ value }) => {
      const valueRefusal = selectInspirationFormRefusal(value);
      setRefusal(valueRefusal);
      if (valueRefusal !== null) setStep(STEP_BY_REFUSAL[valueRefusal]);
      const videoId = parseYoutubeVideoId(value.youtubeLink);
      if (valueRefusal !== null || videoId === null) return;
      await onSave(buildInspirationFields(value, videoId));
    },
  });

  const deezerTrackId = useSelector(form.store, (state) => state.values.deezerTrackId);
  const isSearching = shouldSearchDeezerFor(searchedTitle, deezerTrackId);
  const search = useSongSearch(selectServiceQuery(isSearching, isOnline, searchedTitle));
  const service = describeServiceSearch({ isSearching, isOnline, hits: search.data?.hits });

  const writeTrackFields = (next: InspirationFormValues): void => {
    form.setFieldValue('title', next.title);
    form.setFieldValue('artist', next.artist);
    form.setFieldValue('deezerTrackId', next.deezerTrackId);
    form.setFieldValue('deezerAlbumId', next.deezerAlbumId);
  };

  const typeTitle = (title: string): void => {
    writeTrackFields(changeTitle(form.state.values, title));
    settleLater(title.trim());
  };

  const pickHit = (hit: PickedDeezerHit): void => {
    writeTrackFields(applyPickedHit(form.state.values, hit));
  };

  const setSecondHere = (field: 'startSeconds' | 'endSeconds'): void => {
    const second = playerControl.current?.readCurrentSecond() ?? form.state.values[field];
    form.setFieldValue(field, second);
  };

  const sheetTitle = isNew ? t('inspirations.new') : t('inspirations.edit');

  return (
    <Sheet
      title={sheetTitle}
      label={sheetTitle}
      onClose={onClose}
      subheader={
        <>
          <SectionTabs
            label={sheetTitle}
            layout="stacked"
            tabs={INSPIRATION_FORM_STEPS.map(({ value, labelKey, icon }) => ({
              value,
              label: t(labelKey),
              icon,
            }))}
            value={step}
            onChange={setStep}
          />
          {refusal === null ? null : (
            <HintText tone="danger" role="alert">
              {t(INSPIRATION_FORM_REFUSAL_KEY[refusal])}
            </HintText>
          )}
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit().catch(() => undefined);
      }}
      footer={
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button icon="check" type="submit" variant="primary" size="lg" disabled={isSubmitting}>
              {isNew ? t('common.add') : t('common.save')}
            </Button>
          )}
        </form.Subscribe>
      }
    >
      <div
        className="flex flex-col gap-3 low-phone-with-strip:gap-1"
        hidden={step !== 'song'}
        onInvalidCapture={() => setStep('song')}
      >
        <form.Subscribe
          selector={(state) => [state.values.title, state.values.deezerAlbumId] as const}
        >
          {([title, deezerAlbumId]) => (
            <label className={FIELD_CLASS}>
              {t('inspirations.fields.title')}
              <span className="flex items-center gap-3">
                {deezerAlbumId === null ? null : (
                  <AlbumCover title={title} deezerAlbumId={deezerAlbumId} />
                )}
                <Input
                  data-sheet-focus
                  value={title}
                  maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
                  enterKeyHint="search"
                  onChange={(event) => typeTitle(event.target.value)}
                  onKeyDown={keepEnterFromSubmitting}
                />
              </span>
            </label>
          )}
        </form.Subscribe>
        {service.isListed ? (
          <section className="flex flex-col gap-1">
            <h2 className={composeClassName(SECTION_LABEL_CLASS, 'flex items-center gap-1.5')}>
              {service.isCutOff ? <OfflineGlyph /> : null}
              {t('inspirations.searchResults')}
            </h2>
            <ul className="m-0 flex list-none flex-col p-0">
              {service.hits.map((hit) => (
                <li key={hit.deezerTrackId}>
                  <SongActionRow
                    title={hit.title}
                    detail={hit.artist}
                    leading={<AlbumCover title={hit.title} deezerAlbumId={hit.deezerAlbumId} />}
                    isDisabled={false}
                    onSelect={() => pickHit(hit)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <form.Field name="artist">
          {(field) => (
            <label className={FIELD_CLASS}>
              {t('inspirations.fields.artist')}
              <Input
                value={field.state.value}
                maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => [state.values.artist, state.values.title] as const}>
          {([artist, title]) => (
            <span className="self-start">
              <ButtonAnchor
                href={buildYoutubeSearchUrl(artist, title)}
                mark={<Icon name="search" />}
                size="sm"
              >
                {t('inspirations.searchOnYoutube')}
              </ButtonAnchor>
            </span>
          )}
        </form.Subscribe>
        <form.Field name="youtubeLink">
          {(field) => (
            <label className={FIELD_CLASS}>
              {t('inspirations.fields.youtubeLink')}
              <Input
                type="url"
                inputMode="url"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
      </div>
      <div
        className="flex flex-col gap-2 low-phone:gap-1"
        hidden={step !== 'passage'}
        onInvalidCapture={() => setStep('passage')}
      >
        <form.Subscribe
          selector={(state) => [state.values.youtubeLink, state.values.title] as const}
        >
          {([youtubeLink, title]) => {
            const videoId = parseYoutubeVideoId(youtubeLink);
            return videoId === null ? null : (
              <YoutubePassagePlayer
                key={videoId}
                title={title}
                videoId={videoId}
                startSeconds={initialValues.startSeconds}
                endSeconds={null}
                isAutoplayed={false}
                isCompact
                onControl={rememberPlayerControl}
              />
            );
          }}
        </form.Subscribe>
        <div className="grid grid-cols-2 gap-3">
          <form.Field name="startSeconds">
            {(field) => (
              <PassageSecondField
                label={t('inspirations.fields.start')}
                icon="play"
                setHereLabel={t('inspirations.setStartHere')}
                second={field.state.value}
                onType={(typed) => field.handleChange(readWholeSeconds(typed))}
                onSetHere={() => setSecondHere('startSeconds')}
              />
            )}
          </form.Field>
          <form.Field name="endSeconds">
            {(field) => (
              <PassageSecondField
                label={t('inspirations.fields.end')}
                icon="pause"
                setHereLabel={t('inspirations.setEndHere')}
                second={field.state.value}
                onType={(typed) => field.handleChange(readWholeSeconds(typed))}
                onSetHere={() => setSecondHere('endSeconds')}
              />
            )}
          </form.Field>
        </div>
        <form.Field name="note">
          {(field) => (
            <label className={composeClassName(FIELD_CLASS, 'min-h-0')}>
              {t('inspirations.fields.note')}
              <AutoGrowTextarea
                isOneLineAtFirst
                value={field.state.value}
                maxLength={INSPIRATION_NOTE_MAX_LENGTH}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
      </div>
    </Sheet>
  );
}
