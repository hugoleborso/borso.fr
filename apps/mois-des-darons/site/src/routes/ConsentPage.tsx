import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { EmptyState } from '../components/molecules/EmptyState';
import { ConsentPoster } from '../components/organisms/ConsentPoster';
import { ConsentQuestion } from '../components/organisms/ConsentQuestion';
import { EntranceLayout } from '../components/organisms/EntranceLayout';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { selectReturnHost } from '../lib/consent-request.core';
import { openScreen } from '../lib/navigation.core';
import { navigateTo } from '../lib/navigation.store';
import type { SignedInMember } from '../lib/queries/account.queries';
import { useAnswerConsent, useConsentRequest } from '../lib/queries/assistant-grants.queries';
import { selectConsentView } from './consent.core';

interface ConsentPageProps {
  readonly member: SignedInMember;
  readonly query: string;
}

// @FollowsBlueprint route-detail-page
export function ConsentPage({ member, query }: ConsentPageProps) {
  const { t } = useTranslation();
  const request = useConsentRequest(query);
  const answer = useAnswerConsent(query);
  const view = selectConsentView({
    isDescribed: request.data !== undefined,
    readFailure: request.error,
    answerFailure: answer.error,
  });
  const isInvalid = view === 'invalid';
  const contentByView = {
    loading: null,
    unreachable: <LoadFailure onRetry={() => void request.refetch()} />,
    invalid: (
      <EmptyState icon="retry" title={t('consent.invalid')}>
        <p className="text-[1.0625rem] font-medium">{t('consent.restart')}</p>
        <Button
          variant="quiet"
          onClick={() => {
            navigateTo(openScreen('standings'));
          }}
        >
          {t('consent.leave')}
        </Button>
      </EmptyState>
    ),
    question: (
      <ConsentQuestion
        member={member}
        failure={answer.error}
        isAnswered={answer.isPending || answer.isSuccess}
        onAnswer={answer.mutate}
      />
    ),
  } as const;

  return (
    <EntranceLayout
      poster={
        isInvalid ? undefined : (
          <ConsentPoster
            clientName={request.data?.clientName ?? null}
            returnHost={selectReturnHost(query)}
          />
        )
      }
    >
      {contentByView[view]}
    </EntranceLayout>
  );
}
