import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { ShrinkingGap } from '../components/atoms/ShrinkingGap';
import { TabPanel } from '../components/atoms/TabPanel';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import { TabStrip } from '../components/molecules/TabStrip';
import { PaymentActions } from '../components/organisms/PaymentActions';
import { PaymentInstructionsCard } from '../components/organisms/PaymentInstructionsCard';
import { PaymentWaiverPanel } from '../components/organisms/PaymentWaiverPanel';
import { PushAlertToggle } from '../components/organisms/PushAlertToggle';
import {
  canDeclareTransfer,
  canWithdraw,
  hasSignedCurrentWaiver,
  isRunnerProfileRefusal,
  type PaymentAction,
  type PaymentTab,
  selectPaymentRefusalPlace,
  selectPaymentView,
  selectRegistrationErrorKey,
  selectRegistrationStep,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { MissingPlaceNote } from '../components/organisms/MissingPlaceNote';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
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
const ID_PREFIX = 'payment';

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
  const isDeclaring = useIsSending(declareTransfer.sends, editionSlug);
  const isSigning = useIsSending(acceptWaiver.sends, { editionSlug });
  const isWithdrawing = useIsSending(withdraw.sends, editionSlug);
  const [selectedTab, setSelectedTab] = useState<PaymentTab>('transfer');
  const [hasTickedWaiver, setHasTickedWaiver] = useState(false);
  const [latestAction, setLatestAction] = useState<PaymentAction>('declare');
  const latestError = {
    declare: declareTransfer.error,
    sign: acceptWaiver.error,
    withdraw: withdraw.error,
    alert: null,
  }[latestAction];
  const failure = latestError === null ? null : selectRegistrationErrorKey(latestError);
  const myRegistration = registration.data?.registration ?? null;

  function withdrawAfterConfirmation(): void {
    const isConfirmed = globalThis.confirm(t('payment.confirm-withdraw'));
    for (const slug of listWhen(isConfirmed, editionSlug)) {
      setLatestAction('withdraw');
      withdraw.mutate(slug);
    }
  }

  function renderRegistration(current: RegistrationDto) {
    const step = selectRegistrationStep(current.status);
    const view = selectPaymentView(current);
    const refusalPlace = selectPaymentRefusalPlace(latestAction, view, selectedTab);
    const hasRefusedTransfer = latestAction === 'declare' && failure !== null;
    const place = view === 'transfer-and-waiver' ? 'tab' : 'page';
    const transfer = (
      <>
        {listPresent(current.paymentInstructions).map((instructions) => (
          <PaymentInstructionsCard
            key="instructions"
            place={place}
            instructions={instructions}
            kind={current.kind}
            editionYear={formatEditionYear(
              currentEdition.data?.edition?.startsAt ?? null,
              new Date(getCurrentTime()),
            )}
            locale={i18n.language}
            transferDeclaredAt={current.transferDeclaredAt}
            canDeclare={canDeclareTransfer(current)}
            isDeclaring={isDeclaring}
            onDeclare={() => {
              setLatestAction('declare');
              declareTransfer.mutate(editionSlug);
            }}
          />
        ))}
        {listPresent(refusalPlace === 'transfer' ? failure : null).map((key) => (
          <Fragment key={key}>
            <ShrinkingGap />
            <div className="flex flex-col gap-3 short:grid short:grid-cols-[3fr_4fr] short:items-center short:gap-2">
              <ErrorText>{t(key)}</ErrorText>
              <Show when={isRunnerProfileRefusal(key)}>
                <ActionLink href={SHOTGUN_PATH} variant="secondary">
                  {t('payment.runner-details')}
                </ActionLink>
              </Show>
            </div>
          </Fragment>
        ))}
        <Show when={current.paymentInstructions === null}>
          <MonoNote>{t('payment.details-pending')}</MonoNote>
        </Show>
      </>
    );
    const waiver = (
      <PaymentWaiverPanel
        isTicked={hasTickedWaiver}
        onTickedChange={setHasTickedWaiver}
        isSigning={isSigning}
        failure={refusalPlace === 'waiver' ? failure : null}
        onSign={() => {
          setLatestAction('sign');
          acceptWaiver.mutate({ editionSlug, textVersion: current.waiver.currentVersion });
        }}
      />
    );
    return (
      <div key={current.requestId} className="contents" data-tight={hasRefusedTransfer}>
        <PageHeading size="compact" title={t(selectSeatStatusLabelKey(current.status))} />
        <Show when={step === 'waitlisted'}>
          <dl className="m-0 flex items-baseline justify-between gap-3 border-2 border-ink bg-sky px-4 py-3">
            <dt className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
              {t('payment.waitlist-rank')}
            </dt>
            <dd className="m-0 font-display type-32 font-black leading-none tabular-nums">
              {current.waitlistPosition ?? t('common.empty-value')}
            </dd>
          </dl>
          <div className="border-2 border-ink bg-forest p-3 text-paper">
            <PushAlertToggle
              scope="my-registration"
              isLatestAction={latestAction === 'alert'}
              onAttempt={() => {
                setLatestAction('alert');
              }}
            />
          </div>
        </Show>
        <ShrinkingGap />
        <Show when={view === 'transfer-and-waiver'}>
          <TabStrip
            idPrefix={ID_PREFIX}
            label={t('payment.eyebrow')}
            options={[
              { value: 'transfer', label: t('payment.transfer') },
              { value: 'waiver', label: t('payment.waiver-tab'), isIncomplete: true },
            ]}
            selected={selectedTab}
            onSelect={setSelectedTab}
          />
          <ShrinkingGap />
          <TabPanel idPrefix={ID_PREFIX} value={selectedTab}>
            {{ transfer, waiver }[selectedTab]}
          </TabPanel>
        </Show>
        <Show when={view === 'transfer'}>{transfer}</Show>
        <Show when={step === 'confirmed'}>
          <ActionLink href={CONFIRMATION_PATH}>{t('payment.see-confirmation')}</ActionLink>
        </Show>
        <Show when={step === 'closed'}>
          <p className="m-0 border-2 border-ink bg-bg-elev p-4 text-[16px]">
            {t('payment.closed')}
          </p>
        </Show>
        <Show when={view === 'waiver'}>{waiver}</Show>
        <Show when={hasSignedCurrentWaiver(current.waiver)}>
          <ShrinkingGap />
          <MonoNote tracking="wide">{t('payment.waiver-signed')}</MonoNote>
        </Show>
        {listPresent(refusalPlace === 'page' ? failure : null).map((key) => (
          <ErrorText key={key}>{t(key)}</ErrorText>
        ))}
        <ShrinkingGap />
        <PaymentActions
          hasTeam={current.team !== null}
          canWithdraw={canWithdraw(current)}
          isWithdrawing={isWithdrawing}
          onWithdraw={withdrawAfterConfirmation}
        />
      </div>
    );
  }

  return (
    <Screen>
      <Show when={signedIn.data?.account === null}>
        <SignInPanel place="account" />
      </Show>
      <MissingPlaceNote />
      <Show when={registration.data !== undefined && myRegistration === null}>
        <PageHeading eyebrow={t('payment.eyebrow')} title={t('payment.no-registration')} />
        <ActionLink href={SHOTGUN_PATH}>{t('payment.go-to-shotgun')}</ActionLink>
      </Show>
      {listPresent(myRegistration).map(renderRegistration)}
    </Screen>
  );
}
