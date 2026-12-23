import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { Button } from '../atoms/Button';
import { Show } from '../atoms/Show';
import { WaiverConsent } from './WaiverConsent';

export type PaymentPanelPlace = 'page' | 'tab';

interface PaymentWaiverPanelProps {
  readonly place: PaymentPanelPlace;
  readonly isTicked: boolean;
  readonly onTickedChange: (isTicked: boolean) => void;
  readonly isSigning: boolean;
  readonly onSign: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentWaiverPanel({
  place,
  isTicked,
  onTickedChange,
  isSigning,
  onSign,
}: PaymentWaiverPanelProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3">
      <Show when={place === 'page'}>
        <h2 className="m-0 font-display text-[22px] font-black uppercase">
          {t('payment.waiver-title')}
        </h2>
      </Show>
      <WaiverConsent id="payment-waiver" isChecked={isTicked} onCheckedChange={onTickedChange} />
      <Button variant="primary" disabled={!isTicked || isSigning} onClick={onSign}>
        {t(selectLabel(isSigning, 'payment.signing', 'payment.sign'))}
      </Button>
    </section>
  );
}
