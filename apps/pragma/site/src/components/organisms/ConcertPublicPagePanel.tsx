/** @Feature concert-registrations */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { CONCERT_PRIZE_ICONS, type ConcertPrizeIcon } from '@domain/concert-prize.core';
import { useForm } from '@borso/shared/form/form';
import { type JSX, useState } from 'react';
import { Button as PressableButton, FileTrigger } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { API_BASE } from '../../lib/api.client';
import { readTypedText, selectTypedFields } from '../../lib/form-values.utils';
import { useIsOnline } from '../../lib/online-status.hook';
import {
  useConcertAnnouncement,
  useRemoveConcertPoster,
  useSaveConcertAnnouncement,
  useSaveConcertPoster,
} from '../../lib/queries/concert-announcement.queries';
import {
  findPosterFileRefusal,
  POSTER_FILE_TYPES,
  type PosterRefusalKey,
  PRIZE_LABEL_MAX_LENGTH,
  PUBLIC_MESSAGE_MAX_LENGTH,
} from '../../routes/concerts/concert-public-page.core';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { PreviewImage } from '../atoms/PreviewImage';
import { Textarea } from '../atoms/Textarea';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PrizeIconChoice } from '../molecules/PrizeIconChoice';
import { FailureSentence } from '../molecules/FailureSentence';
import { SegmentedChoice } from '../molecules/SegmentedChoice';
import { describePosterPanel } from './concert-poster-panel.core';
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
  seen: z.object({
    prizeLabel: z.string().nullable(),
    prizeIcon: z.enum(CONCERT_PRIZE_ICONS),
    message: z.string().nullable(),
  }),
});

export interface ConcertPublicPagePanelProps {
  readonly sessionId: string;
}

interface StoredAnnouncement {
  readonly prizeLabel: string | null;
  readonly prizeIcon: ConcertPrizeIcon;
  readonly message: string | null;
}

interface AnnouncementFormProps {
  readonly stored: StoredAnnouncement;
  readonly onSave: (sent: StoredAnnouncement, seen: StoredAnnouncement) => Promise<unknown>;
}

// @FollowsBlueprint route-form
function AnnouncementForm({ stored, onSave }: AnnouncementFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: {
      prizeLabel: stored.prizeLabel ?? '',
      prizeIcon: stored.prizeIcon,
      message: stored.message ?? '',
      seen: stored,
    },
    validators: { onChange: announcementFormSchema },
    onSubmit: ({ value: { prizeLabel, prizeIcon, message, seen }, formApi }) => {
      const sent = {
        prizeLabel: readTypedText(prizeLabel),
        prizeIcon,
        message: readTypedText(message),
      };
      formApi.setFieldValue('seen', sent);
      onSave(sent, seen).catch(() => formApi.setFieldValue('seen', seen));
    },
  });
  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-2 [@media(height<45rem)]:gap-1 low-phone:gap-0.5!"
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
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              type="submit"
              icon="check"
              variant="secondary"
              className="shrink-0"
              disabled={isSubmitting}
            >
              {t('common.save')}
            </Button>
          )}
        </form.Subscribe>
      </div>
    </form>
  );
}

// @FollowsBlueprint organism-query-owning
export function ConcertPublicPagePanel({ sessionId }: ConcertPublicPagePanelProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const announcement = useConcertAnnouncement(sessionId);
  const save = useSaveConcertAnnouncement();
  const sendPoster = useSaveConcertPoster();
  const removePoster = useRemoveConcertPoster();
  const isSendingPoster = useIsSending(sendPoster.sends, { sessionId });
  const [part, setPart] = useState<PublicPagePart>('poster');
  const [fileRefusal, setFileRefusal] = useState<PosterRefusalKey | null>(null);
  const posterUrl = announcement.data?.posterUrl ?? null;
  const poster = describePosterPanel({
    posterUrl,
    fileRefusal,
    sendError: sendPoster.error,
    isSending: isSendingPoster,
    isOnline,
  });

  const choosePoster = (files: FileList | null): void => {
    const file = files?.[0];
    if (file === undefined) return;
    const refusalKey = findPosterFileRefusal(file.type, file.size);
    setFileRefusal(refusalKey);
    if (refusalKey !== null) return;
    sendPoster.mutate({ sessionId, poster: file });
  };

  const [isConfirmingPosterRemoval, setIsConfirmingPosterRemoval] = useState(false);

  const confirmPosterRemoval = (): void => {
    setIsConfirmingPosterRemoval(false);
    setFileRefusal(null);
    sendPoster.reset();
    removePoster.mutate({ sessionId });
  };

  const saveAnnouncement = async (
    sent: StoredAnnouncement,
    seen: StoredAnnouncement,
  ): Promise<unknown> =>
    await save.mutateAsync({ sessionId, ...selectTypedFields(sent, seen), seen });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 low-phone:gap-1">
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
                  source={`${API_BASE}${posterUrl}`}
                  alternativeText={t('sessions.posterCurrent')}
                  className="block h-auto w-30 shrink-0 rounded-md max-[22.5rem]:w-24 [@media(height<45rem)]:w-24"
                />
              )}
              <div className="flex flex-auto flex-col gap-2.5">
                <FileTrigger acceptedFileTypes={[...POSTER_FILE_TYPES]} onSelect={choosePoster}>
                  <PressableButton
                    isDisabled={poster.isChooseDisabled}
                    className={POSTER_TRIGGER_CLASS}
                  >
                    {isOnline ? <Icon name="upload" size="md" /> : <OfflineGlyph size="md" />}
                    {t(poster.chooseKey)}
                  </PressableButton>
                </FileTrigger>
                {posterUrl === null ? null : (
                  <Button
                    icon="trash"
                    variant="quiet"
                    className="w-full border border-rule text-danger"
                    disabled={isSendingPoster}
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
            {poster.refusalKey === null ? null : (
              <FailureSentence error={sendPoster.error}>{t(poster.refusalKey)}</FailureSentence>
            )}
          </Card>
        </div>
      </div>

      <div hidden={part !== 'announcement'} className="flex max-h-120 min-h-0 flex-1 flex-col">
        <Card
          className={composeClassName(
            PANEL_CARD_CLASS,
            'min-h-0 flex-1 py-3 [@media(height<45rem)]:py-2 low-phone:py-1!',
          )}
        >
          {announcement.data === undefined ? null : (
            <AnnouncementForm
              stored={{
                prizeLabel: announcement.data.prizeLabel,
                prizeIcon: announcement.data.prizeIcon,
                message: announcement.data.message,
              }}
              onSave={saveAnnouncement}
            />
          )}
        </Card>
      </div>

      {isConfirmingPosterRemoval ? (
        <ConfirmDialog
          question={t('sessions.posterRemoveConfirm')}
          confirmLabel={t('sessions.posterRemoveTitle')}
          onConfirm={confirmPosterRemoval}
          onCancel={() => setIsConfirmingPosterRemoval(false)}
        />
      ) : null}
    </div>
  );
}
