import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import { WaiverConsent } from '../components/molecules/WaiverConsent';
import { PaymentInstructionsCard } from '../components/organisms/PaymentInstructionsCard';
import { PushAlertToggle } from '../components/organisms/PushAlertToggle';
import {
  canDeclareTransfer,
  canWithdraw,
  hasSignedCurrentWaiver,
  isRunnerProfileRefusal,
  requiresWaiverSignature,
  type RegistrationErrorKey,
  selectRegistrationErrorKey,
  selectRegistrationStep,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { selectLabel } from '../lib/label.utils';
import { listPresent, listWhen } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useAcceptWaiver,
  useDeclareTransferSent,
  useMyRegistration,
  useWithdrawMyRegistration,
} from '../lib/queries/registration.queries';
import type { RegistrationDto } from '../lib/race.types';

const SHOTGUN_PATH = '/shotgun';
const CONFIRMATION_PATH = '/confirmation';
const TEAM_PATH = '/equipe';

// @FollowsBlueprint route-list-page
export function PaymentPage() {
  const { t, i18n } = useTranslation();
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const registration = useMyRegistration(editionSlug, account !== null);
  const declareTransfer = useDeclareTransferSent();
  const withdraw = useWithdrawMyRegistration();
  const acceptWaiver = useAcceptWaiver();
  const [hasTickedWaiver, setHasTickedWaiver] = useState(false);
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const [declareFailure, setDeclareFailure] = useState<RegistrationErrorKey | null>(null);
  const myRegistration = registration.data?.registration ?? null;

  function reportFailure(error: unknown): void {
    setFailure(selectRegistrationErrorKey(error));
  }

  function withdrawAfterConfirmation(): void {
    const isConfirmed = globalThis.confirm(t('payment.confirm-withdraw'));
    for (const slug of listWhen(isConfirmed, editionSlug)) {
      setFailure(null);
      withdraw.mutate(slug, { onError: reportFailure });
    }
  }

  function renderRegistration(current: RegistrationDto) {
    const step = selectRegistrationStep(current.status);
    return (
      <div key={current.requestId} className="flex flex-col gap-[18px]">
        <PageHeading
          eyebrow={current.paymentReference}
          title={t(selectSeatStatusLabelKey(current.status))}
        />
        <Show when={step === 'waitlisted'}>
          <dl className="m-0 flex items-baseline justify-between gap-3 border-2 border-ink bg-sky p-4">
            <dt className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
              {t('payment.waitlist-rank')}
            </dt>
            <dd className="m-0 font-display text-[32px] font-black leading-none tabular-nums">
              {current.waitlistPosition ?? t('common.empty-value')}
            </dd>
          </dl>
          <div className="border-2 border-ink bg-forest p-3 text-paper">
            <PushAlertToggle scope="my-registration" />
          </div>
        </Show>
        <Show when={step === 'pay'}>
          {listPresent(current.paymentInstructions).map((instructions) => (
            <PaymentInstructionsCard
              key="instructions"
              instructions={instructions}
              kind={current.kind}
              editionYear={formatEditionYear(
                currentEdition.data?.edition?.startsAt ?? null,
                new Date(getCurrentTime()),
              )}
              locale={i18n.language}
              transferDeclaredAt={current.transferDeclaredAt}
              canDeclare={canDeclareTransfer(current)}
              isDeclaring={declareTransfer.isPending}
              onDeclare={() => {
                setDeclareFailure(null);
                declareTransfer.mutate(editionSlug, {
                  onError: (error) => {
                    setDeclareFailure(selectRegistrationErrorKey(error));
                  },
                });
              }}
            />
          ))}
          {listPresent(declareFailure).map((key) => (
            <div key={key} className="flex flex-col gap-3">
              <ErrorText>{t(key)}</ErrorText>
              <Show when={isRunnerProfileRefusal(key)}>
                <ActionLink href={SHOTGUN_PATH} variant="secondary">
                  {t('payment.runner-details')}
                </ActionLink>
              </Show>
            </div>
          ))}
          <Show when={current.paymentInstructions === null}>
            <MonoNote>{t('payment.details-pending')}</MonoNote>
          </Show>
        </Show>
        <Show when={step === 'confirmed'}>
          <ActionLink href={CONFIRMATION_PATH}>{t('payment.see-confirmation')}</ActionLink>
        </Show>
        <Show when={step === 'closed'}>
          <p className="m-0 border-2 border-ink bg-bg-elev p-4 text-[16px]">
            {t('payment.closed')}
          </p>
        </Show>
        <Show when={requiresWaiverSignature(current)}>
          <section className="flex flex-col gap-3">
            <h2 className="m-0 font-display text-[22px] font-black uppercase">
              {t('payment.waiver-title')}
            </h2>
            <WaiverConsent
              id="payment-waiver"
              isChecked={hasTickedWaiver}
              onCheckedChange={setHasTickedWaiver}
            />
            <Button
              variant="primary"
              disabled={!hasTickedWaiver || acceptWaiver.isPending}
              onClick={() => {
                setFailure(null);
                acceptWaiver.mutate(
                  { editionSlug, textVersion: current.waiver.currentVersion },
                  { onError: reportFailure },
                );
              }}
            >
              {t(selectLabel(acceptWaiver.isPending, 'payment.signing', 'payment.sign'))}
            </Button>
          </section>
        </Show>
        <Show when={hasSignedCurrentWaiver(current.waiver)}>
          <MonoNote tracking="wide">{t('payment.waiver-signed')}</MonoNote>
        </Show>
        <Show when={current.team !== null}>
          <ActionLink href={TEAM_PATH} variant="secondary">
            {t('payment.my-team')}
          </ActionLink>
        </Show>
        {listPresent(failure).map((key) => (
          <ErrorText key={key}>{t(key)}</ErrorText>
        ))}
        <Show when={canWithdraw(current)}>
          <Button
            variant="danger"
            disabled={withdraw.isPending}
            onClick={withdrawAfterConfirmation}
          >
            {t('payment.withdraw')}
          </Button>
        </Show>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      <Show when={registration.isSuccess && myRegistration === null}>
        <PageHeading eyebrow={t('payment.eyebrow')} title={t('payment.no-registration')} />
        <ActionLink href={SHOTGUN_PATH}>{t('payment.go-to-shotgun')}</ActionLink>
      </Show>
      {listPresent(myRegistration).map(renderRegistration)}
    </div>
  );
}
