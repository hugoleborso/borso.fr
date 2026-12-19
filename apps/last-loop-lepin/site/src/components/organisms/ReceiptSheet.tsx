import { useTranslation } from 'react-i18next';
import { formatRaceDate } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type { Receipt } from './receipt.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PageHeading } from '../atoms/PageHeading';
import { ReceiptRow } from '../atoms/ReceiptRow';
import { formatEuros } from './registration-status.core';

const PAYMENT_METHOD_KEY = { transfer: 'receipt.method.transfer' } as const;

interface ReceiptSheetProps {
  readonly receipt: Receipt;
  readonly locale: string;
}

// @FollowsBlueprint organism-presentational
export function ReceiptSheet({ receipt, locale }: ReceiptSheetProps) {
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
      <div className="flex flex-col print:hidden">
        <Button
          variant="primary"
          justify="between"
          onClick={() => {
            globalThis.print();
          }}
        >
          {t('receipt.print')}
          <Icon name="download" />
        </Button>
      </div>
    </div>
  );
}
