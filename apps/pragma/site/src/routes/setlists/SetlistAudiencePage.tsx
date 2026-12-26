/** @Feature audience-voting */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { VotingRoundPanel } from '../../components/organisms/VotingRoundPanel';
import { isRecordGone } from '../../lib/missing-record.utils';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { selectConcertSessionId } from '../../lib/setlist-index.core';
import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';
import { useSetlistSessions } from '../../lib/setlist-sessions.hook';

// @FollowsBlueprint route-detail-page
export function SetlistAudiencePage(): JSX.Element {
  const { t } = useTranslation();
  const { setlistId = '' } = useParams<{ setlistId: string }>();
  const setlist = useSetlist(setlistId);
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const sessions = useSetlistSessions(setlistId);
  const concertSessionId = sessions && selectConcertSessionId(sessions);
  if (setlist.data === undefined && isRecordGone(setlist.error)) {
    return (
      <NotFoundNotice
        message={t('setlist.notFound')}
        error={setlist.error}
        backTo="/setlists"
        backLabel={t('setlist.title')}
      />
    );
  }
  const setlistName =
    setlist.data === undefined
      ? t('setlist.title')
      : selectSetlistDisplayName(setlist.data.setlist.name, t('setlist.untitled'));

  return (
    <section className="px-4 sm:px-9 py-4 low-phone:pb-1 sm:py-7 max-w-[960px] flex flex-col">
      <PageHeader
        back={{ to: `/setlists/${setlistId}`, label: setlistName }}
        title={t('audience.panelTitle')}
      >
        <div ref={setPinnedArea} />
      </PageHeader>
      {concertSessionId === undefined ? null : concertSessionId === null ? (
        <p className="text-ink-soft italic text-meta">{t('setlist.noConcert')}</p>
      ) : (
        <VotingRoundPanel sessionId={concertSessionId} pinnedArea={pinnedArea} />
      )}
    </section>
  );
}
