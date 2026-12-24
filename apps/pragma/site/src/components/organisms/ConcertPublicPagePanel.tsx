/** @Feature concert-registrations */

import { CONCERT_PRIZE_ICONS, type ConcertPrizeIcon } from '@domain/concert-prize.core';
import { useForm } from '@tanstack/react-form';
import { type JSX, useState } from 'react';
import { Button as PressableButton, FileTrigger } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  useConcertAnnouncement,
  useSaveConcertAnnouncement,
} from '../../lib/queries/concert-registrations.queries';
import {
  findPosterFileRefusal,
  normaliseMessage,
  POSTER_FILE_TYPES,
  type PosterRefusalKey,
  PRIZE_LABEL_MAX_LENGTH,
  PUBLIC_MESSAGE_MAX_LENGTH,
  selectPublicPageSaveErrorKey,
} from '../../routes/concerts/concert-public-page.core';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { PreviewImage } from '../atoms/PreviewImage';
import { Textarea } from '../atoms/Textarea';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PrizeIconChoice } from '../molecules/PrizeIconChoice';
import { SegmentedChoice } from '../molecules/SegmentedChoice';
import { VisitorQrCodeAction } from './VisitorQrCodeAction';

type PublicPagePart = 'poster' | 'announcement';

const MESSAGE_ROWS = 3;
const POSTER_TRIGGER_CLASS =
  'inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-0 bg-sunk px-4 ' +
  'text-body text-ink hover:bg-hover disabled:cursor-not-allowed disabled:text-ink-soft ' +
  'data-focus-visible:outline-3 data-focus-visible:outline-focus';
const PANEL_CARD_CLASS = 'flex flex-col gap-3.5 p-4';
const announcementFormSchema = z.object({
  prizeLabel: z.string().max(PRIZE_LABEL_MAX_LENGTH),
  prizeIcon: z.enum(CONCERT_PRIZE_ICONS),
  message: z.string().max(PUBLIC_MESSAGE_MAX_LENGTH),
});

export interface ConcertPublicPagePanelProps {
  readonly sessionId: string;
}

interface AnnouncementValues {
  readonly prizeLabel: string;
  readonly prizeIcon: ConcertPrizeIcon;
  readonly message: string;
}

interface AnnouncementFormProps {
  readonly initialValues: AnnouncementValues;
  readonly isSaving: boolean;
  readonly failure: string | null;
  readonly onSave: (values: AnnouncementValues) => void;
}

// @FollowsBlueprint route-form
function AnnouncementForm({
  initialValues,
  isSaving,
  failure,
  onSave,
}: AnnouncementFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: initialValues,
    validators: { onChange: announcementFormSchema },
    onSubmit: ({ value }) => onSave(value),
  });
  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-2 [@media(height<45rem)]:gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <label className={FIELD_LABEL_CLASS} htmlFor="concert-prize-label">
        {t('sessions.prizeLabel')}
      </label>
      <form.Field name="prizeLabel">
        {(field) => (
          <Input
            id="concert-prize-label"
            type="text"
            value={field.state.value}
            maxLength={PRIZE_LABEL_MAX_LENGTH}
            placeholder={t('sessions.prizeLabelPlaceholder')}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <form.Field name="prizeIcon">
        {(field) => <PrizeIconChoice value={field.state.value} onChange={field.handleChange} />}
      </form.Field>
      <label className={FIELD_LABEL_CLASS} htmlFor="concert-public-message">
        {t('sessions.publicMessage')}
      </label>
      <form.Field name="message">
        {(field) => (
          <Textarea
            id="concert-public-message"
            rows={MESSAGE_ROWS}
            className="min-h-11 flex-auto"
            value={field.state.value}
            maxLength={PUBLIC_MESSAGE_MAX_LENGTH}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <div className="flex shrink-0 items-center gap-2">
        <form.Subscribe selector={(state) => state.canSubmit}>
          {(canSubmit) => (
            <Button
              type="submit"
              icon="check"
              variant="secondary"
              className="shrink-0"
              disabled={!canSubmit || isSaving}
            >
              {t('common.save')}
            </Button>
          )}
        </form.Subscribe>
        {failure === null ? null : (
          <p className="m-0 min-w-0 text-label text-danger" role="alert">
            {failure}
          </p>
        )}
      </div>
    </form>
  );
}

// @FollowsBlueprint organism-query-owning
export function ConcertPublicPagePanel({ sessionId }: ConcertPublicPagePanelProps): JSX.Element {
  const { t } = useTranslation();
  const announcement = useConcertAnnouncement(sessionId);
  const save = useSaveConcertAnnouncement();
  const [part, setPart] = useState<PublicPagePart>('poster');
  const [posterRefusal, setPosterRefusal] = useState<PosterRefusalKey | null>(null);
  const posterUrl = announcement.data?.posterUrl ?? null;
  const saveErrorKey = selectPublicPageSaveErrorKey(save.error);
  const saveFailure = saveErrorKey === null ? null : t(saveErrorKey);
  const isAnnouncementShown = part === 'announcement';
  const announcementFailure = isAnnouncementShown ? saveFailure : null;
  const posterFailure = isAnnouncementShown ? null : saveFailure;

  const choosePoster = (files: FileList | null): void => {
    const file = files?.[0];
    if (file === undefined) return;
    const refusalKey = findPosterFileRefusal(file.type, file.size);
    setPosterRefusal(refusalKey);
    if (refusalKey !== null) return;
    save.mutate({ sessionId, poster: file });
  };

  const [isConfirmingPosterRemoval, setIsConfirmingPosterRemoval] = useState(false);

  const removePoster = (): void => {
    setIsConfirmingPosterRemoval(false);
    setPosterRefusal(null);
    save.mutate({ sessionId, poster: null });
  };

  const saveAnnouncement = (values: AnnouncementValues): void => {
    save.mutate({
      sessionId,
      prizeLabel: normaliseMessage(values.prizeLabel),
      prizeIcon: values.prizeIcon,
      message: normaliseMessage(values.message),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <SegmentedChoice
        legend={t('sessions.view.public')}
        options={[
          { value: 'poster', label: t('sessions.poster') },
          { value: 'announcement', label: t('sessions.prizeAndMessage') },
        ]}
        value={part}
        onChange={setPart}
      />
      <div hidden={part !== 'poster'}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <VisitorQrCodeAction />
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-meta text-accent-strong underline-offset-4 hover:underline"
            >
              {t('sessions.publicPageOpen')}
            </a>
          </div>
          <Card className={PANEL_CARD_CLASS}>
            <div className="flex items-start gap-3.5">
              {posterUrl === null ? null : (
                <PreviewImage
                  source={posterUrl}
                  alternativeText={t('sessions.posterCurrent')}
                  className="block h-auto w-30 shrink-0 rounded-md"
                />
              )}
              <div className="flex flex-auto flex-col gap-2.5">
                <FileTrigger acceptedFileTypes={[...POSTER_FILE_TYPES]} onSelect={choosePoster}>
                  <PressableButton isDisabled={save.isPending} className={POSTER_TRIGGER_CLASS}>
                    <Icon name="upload" size="md" />
                    {t(posterUrl === null ? 'sessions.posterAdd' : 'sessions.posterReplace')}
                  </PressableButton>
                </FileTrigger>
                {posterUrl === null ? null : (
                  <Button
                    icon="trash"
                    variant="quiet"
                    className="w-full border border-rule text-danger"
                    disabled={save.isPending}
                    onClick={() => setIsConfirmingPosterRemoval(true)}
                  >
                    {t('sessions.posterRemove')}
                  </Button>
                )}
                <p className="m-0 text-label font-normal text-ink-faint">
                  {t('sessions.posterTypes')}
                </p>
              </div>
            </div>
            {posterRefusal === null ? null : (
              <p className="m-0 text-meta text-danger" role="alert">
                {t(posterRefusal)}
              </p>
            )}
          </Card>
          {posterFailure === null ? null : (
            <p className="m-0 text-meta text-danger" role="alert">
              {posterFailure}
            </p>
          )}
        </div>
      </div>

      <div hidden={part !== 'announcement'} className="flex max-h-120 min-h-0 flex-1 flex-col">
        <Card
          className={composeClassName(
            PANEL_CARD_CLASS,
            'min-h-0 flex-1 py-3 [@media(height<45rem)]:py-2',
          )}
        >
          {announcement.data === undefined ? null : (
            <AnnouncementForm
              initialValues={{
                prizeLabel: announcement.data.prizeLabel ?? '',
                prizeIcon: announcement.data.prizeIcon,
                message: announcement.data.message ?? '',
              }}
              isSaving={save.isPending}
              failure={announcementFailure}
              onSave={saveAnnouncement}
            />
          )}
        </Card>
      </div>

      {isConfirmingPosterRemoval ? (
        <ConfirmDialog
          question={t('sessions.posterRemoveConfirm')}
          confirmLabel={t('sessions.posterRemoveTitle')}
          onConfirm={removePoster}
          onCancel={() => setIsConfirmingPosterRemoval(false)}
        />
      ) : null}
    </div>
  );
}
