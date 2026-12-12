import { useTranslation } from 'react-i18next';
import { Icon } from '../components/atoms/Icon';
import { MonoNote } from '../components/atoms/MonoNote';
import { PageHeading } from '../components/atoms/PageHeading';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { formatEuros } from '../components/organisms/registration-status.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { formatRaceDate } from '../lib/formatters.utils';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyRegistration } from '../lib/queries/registration.queries';
import { buildReceipt, type Receipt } from './receipt.core';

const ACCOUNT_PATH = '/compte';

const PAYMENT_METHOD_KEY = { transfer: 'receipt.method.transfer' } as const;

const ROW_CLASS =
  'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line py-3 last:border-b-0';

interface ReceiptRowProps {
  readonly label: string;
  readonly value: string;
}

function ReceiptRow({ label, value }: ReceiptRowProps) {
  return (
    <div className={ROW_CLASS}>
      <dt className="font-mono text-[12px] uppercase tracking-[0.1em] text-ink-3">{label}</dt>
      <dd className="m-0 text-right text-[16px] font-semibold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

interface ReceiptSheetProps {
  readonly receipt: Receipt;
  readonly locale: string;
}

function ReceiptSheet({ receipt, locale }: ReceiptSheetProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeading eyebrow={t('receipt.eyebrow')} title={receipt.editionName} />
      <dl className="m-0 flex flex-col border-2 border-ink bg-card px-4">
        <ReceiptRow label={t('receipt.edition')} value={receipt.editionName} />
        <ReceiptRow label={t('receipt.holder')} value={receipt.holderName} />
        {listPresent(receipt.bibLabel).map((bibLabel) => (
          <ReceiptRow key="bib" label={t('receipt.bib')} value={bibLabel} />
        ))}
        <ReceiptRow label={t('receipt.amount')} value={formatEuros(receipt.amountCents, locale)} />
        <ReceiptRow label={t('receipt.reference')} value={receipt.paymentReference} />
        <ReceiptRow
          label={t('receipt.payment-method')}
          value={t(PAYMENT_METHOD_KEY[receipt.paymentMethod])}
        />
        <ReceiptRow
          label={t('receipt.paid-at')}
          value={formatRaceDate(new Date(receipt.paidAt), locale)}
        />
      </dl>
      <p className="m-0 text-[14px] text-ink-2">{t('receipt.note')}</p>
      <button
        type="button"
        className="flex min-h-14 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust print:hidden"
        onClick={() => {
          globalThis.print();
        }}
      >
        {t('receipt.print')}
        <Icon name="download" />
      </button>
    </div>
  );
}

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
