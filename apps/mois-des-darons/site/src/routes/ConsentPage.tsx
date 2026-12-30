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
import { describeConsent } from './consent.core';

interface ConsentPageProps {
  readonly member: SignedInMember;
  readonly query: string;
}

// @FollowsBlueprint route-detail-page
export function ConsentPage({ member, query }: ConsentPageProps) {
  const { t } = useTranslation();
  const request = useConsentRequest(query);
  const answer = useAnswerConsent(query);
  const { step, isAnswered } = describeConsent({
    isDescribed: request.data !== undefined,
    readFailure: request.error,
    answerFailure: answer.error,
    isAnswering: answer.isPending,
    hasAnswered: answer.isSuccess,
  });
  const isInvalid = step === 'invalid';
  const contentByStep = {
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
        isAnswered={isAnswered}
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
      {contentByStep[step]}
    </EntranceLayout>
  );
}
