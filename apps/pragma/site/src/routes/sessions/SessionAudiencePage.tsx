/** @Feature audience-voting */

import { type JSX, useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { VotingRoundPanel } from '../../components/organisms/VotingRoundPanel';
import { useSession } from '../../lib/queries/sessions.queries';
import { useSessionLabel } from '../../lib/session-label.hook';

// @FollowsBlueprint route-detail-page
export function SessionAudiencePage(): JSX.Element {
  const { t } = useTranslation();
  const labelOf = useSessionLabel();
  const { sessionId } = useParams<{ sessionId: string }>();
  const sessionQuery = useSession(sessionId ?? '', sessionId !== undefined);
  const session = sessionQuery.data?.session ?? null;
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);

  if (selectReadOutcome([sessionQuery]) === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 text-ink-soft italic text-meta">
        {t('common.loading')}
      </p>
    );
  }
  if (session === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(sessionQuery.error, t('sessions.sessionNotFound'))}
        error={sessionQuery.error}
        backTo="/sessions"
        backLabel={t('sessions.title')}
      />
    );
  }

  return (
    <section className="flex max-w-[960px] flex-col gap-3 px-4 py-4 low-phone:pb-1 sm:px-9 sm:py-7">
      <PageHeader
        back={{ to: `/sessions/${session.id}`, label: labelOf(session) }}
        title={t('audience.panelTitle')}
        className="mb-0 sm:mb-0"
      >
        <div ref={setPinnedArea} />
      </PageHeader>
      <VotingRoundPanel sessionId={session.id} pinnedArea={pinnedArea} />
    </section>
  );
}
