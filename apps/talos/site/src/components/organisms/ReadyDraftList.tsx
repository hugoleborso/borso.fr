import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollingList } from '../atoms/ScrollingList';
import { QueryState } from '../molecules/QueryState';
import { ReadyDraftCard } from '../molecules/ReadyDraftCard';
import { useDeleteDraft, useDrafts } from '../../lib/queries/drafts.queries';
import {
  describeRecipients,
  selectChannelAppearance,
  selectReadyDraftsNewestFirst,
  summarizeDraftBody,
} from './draft-board.core';

// @FollowsBlueprint organism-mutation-panel
export function ReadyDraftList(): JSX.Element {
  const { t } = useTranslation();
  const drafts = useDrafts();
  const deleteDraft = useDeleteDraft();
  if (drafts.data === undefined) {
    return <QueryState isPending={drafts.isPending} onRetry={() => void drafts.refetch()} />;
  }
  const ready = selectReadyDraftsNewestFirst(drafts.data.items);
  if (ready.length === 0) {
    return <p className="m-0 py-2 text-body-sm text-ink-muted">{t('drafts.list.empty')}</p>;
  }
  return (
    <ScrollingList className="flex flex-col gap-3 *:shrink-0 short:gap-2">
      {ready.map((draft) => {
        const channel = selectChannelAppearance(draft.channel);
        return (
          <ReadyDraftCard
            key={draft.slug}
            href={`/drafts/${draft.slug}`}
            channelIcon={channel.icon}
            labelLine={t('drafts.card.label', {
              channel: t(channel.labelKey),
              recipients: describeRecipients(draft.recipients),
            })}
            {...(draft.subject === undefined ? {} : { subject: draft.subject })}
            preview={summarizeDraftBody(draft.body)}
            onDelete={() => deleteDraft.mutate({ slug: draft.slug })}
          />
        );
      })}
    </ScrollingList>
  );
}
