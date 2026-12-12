import { useTranslation } from 'react-i18next';
import { MonoNote } from '../components/atoms/MonoNote';
import { PageHeading } from '../components/atoms/PageHeading';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { ReceiptSheet } from '../components/organisms/ReceiptSheet';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyRegistration } from '../lib/queries/registration.queries';
import { buildReceipt } from '../components/organisms/receipt.core';

const ACCOUNT_PATH = '/compte';

// @FollowsBlueprint route-list-page
export function ReceiptPage() {
  const { t, i18n } = useTranslation();
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const registration = useMyRegistration(edition?.slug ?? '', account !== null);
  const receipts = listPresent(registration.data?.registration ?? null).flatMap((current) =>
    listPresent(buildReceipt(current, edition?.displayName ?? '', account?.displayName ?? '')),
  );
  const isReceiptMissing = registration.isSuccess && receipts.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {receipts.map((receipt) => (
        <ReceiptSheet key={receipt.paymentReference} receipt={receipt} locale={i18n.language} />
      ))}
      <Show when={isReceiptMissing}>
        <PageHeading eyebrow={t('receipt.eyebrow')} title={t('receipt.none-title')} />
        <MonoNote>{t('receipt.none')}</MonoNote>
        <ActionLink href={ACCOUNT_PATH}>{t('confirmation.my-account')}</ActionLink>
      </Show>
    </div>
  );
}
