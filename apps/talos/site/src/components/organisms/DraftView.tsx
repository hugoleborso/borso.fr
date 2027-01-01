import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { isDraftReady } from '@domain/draft-status.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BottomButtons } from '../atoms/BottomButtons';
import { Button } from '../atoms/Button';
import { buttonVariants } from '../atoms/button.variants';
import { Chip } from '../atoms/Chip';
import { Icon } from '../atoms/Icon';
import { MessageText } from '../atoms/MessageText';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { BackLink } from '../molecules/BackLink';
import { EmptyState } from '../molecules/EmptyState';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { useDraftActions } from '../../lib/draft-actions.hook';
import { useDrafts } from '../../lib/queries/drafts.queries';
import {
  describeRecipients,
  findDraft,
  selectChannelAppearance,
  selectDraftStatusAppearance,
} from './draft-board.core';
import { DraftRecipients } from './DraftRecipients';
import { useMessageRoom } from './message-room.hook';

const DRAFTS_PATH = '/drafts';

export interface DraftViewProps {
  readonly slug: string;
}

// @FollowsBlueprint organism-query-owning
export function DraftView({ slug }: DraftViewProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const drafts = useDrafts();
  const actions = useDraftActions();
  const isWriting = useIsSending(actions.sends, { slug });
  const room = useMessageRoom();
  const draft = findDraft(drafts.data?.items ?? [], slug);
  if (drafts.data === undefined) {
    return (
      <>
        <BackLink to={DRAFTS_PATH} label={t('common.back')} />
        <QueryState isPending={drafts.isPending} onRetry={() => void drafts.refetch()} />
      </>
    );
  }
  if (draft === null) {
    return (
      <>
        <BackLink to={DRAFTS_PATH} label={t('common.back')} />
        <EmptyState icon="draft" label={t('drafts.not-found')} />
      </>
    );
  }
  const channel = selectChannelAppearance(draft.channel);
  const status = selectDraftStatusAppearance(draft.status);
  const isReady = isDraftReady(draft.status);
  return (
    <ScreenFrame className="gap-3 pb-3 short:gap-2">
      <BackLink to={DRAFTS_PATH} label={t('common.back')} />
      <div ref={room.trackFrame} className="flex flex-wrap items-center gap-1.5 short:gap-y-0">
        <Chip tone="patina">
          <Icon name={channel.icon} size={13} />
          {t(channel.labelKey)}
        </Chip>
        <DraftRecipients recipients={draft.recipients} droppedCount={room.droppedCount} />
        <Chip tone={status.tone}>
          {t(status.labelKey)}
          {draft.sentOn === undefined ? null : ` · ${formatShortDay(draft.sentOn, DISPLAY_LOCALE)}`}
        </Chip>
      </div>
      {draft.subject === undefined ? null : (
        <div className="flex flex-col shrink-0 max-h-[clamp(3rem,calc(var(--screen-frame-height)-29rem),4.5rem)] short:max-h-18">
          <LongText
            title={draft.subject}
            titleLine={
              <h1 className="m-0 text-heading in-data-text-viewer:text-reading text-ink wrap-anywhere">
                {draft.subject}
              </h1>
            }
          />
        </div>
      )}
      <div ref={room.measureMessage} className="flex flex-col min-h-0">
        <LongText title={draft.subject ?? describeRecipients(draft.recipients)} frame="card">
          <MessageText>{draft.body}</MessageText>
        </LongText>
      </div>
      <BottomButtons className="grid grid-cols-2">
        <Button variant="primary" onClick={() => actions.copy(draft.body)}>
          <Icon name="copy" size={18} />
          {t('drafts.copy')}
        </Button>
        {draft.link === undefined ? null : (
          <a
            href={draft.link}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: 'secondary' })}
          >
            <Icon name="open" size={18} />
            {t('drafts.open-link')}
          </a>
        )}
        {isReady ? (
          <>
            <Button
              disabled={isWriting}
              onClick={() => {
                actions.markSent(slug);
                void navigate(DRAFTS_PATH);
              }}
            >
              <Icon name="sent" size={18} />
              {t('drafts.sent')}
            </Button>
            <Button
              variant="quiet"
              disabled={isWriting}
              onClick={() => {
                actions.abandon(slug);
                void navigate(DRAFTS_PATH);
              }}
            >
              <Icon name="abandon" size={18} />
              {t('drafts.abandon')}
            </Button>
          </>
        ) : null}
      </BottomButtons>
    </ScreenFrame>
  );
}
