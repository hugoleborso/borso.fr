import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { Button } from '../atoms/Button';
import { WaiverConsent } from './WaiverConsent';

interface PaymentWaiverPanelProps {
  readonly isTicked: boolean;
  readonly onTickedChange: (isTicked: boolean) => void;
  readonly isSigning: boolean;
  readonly onSign: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentWaiverPanel({
  isTicked,
  onTickedChange,
  isSigning,
  onSign,
}: PaymentWaiverPanelProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3">
      <WaiverConsent id="payment-waiver" isChecked={isTicked} onCheckedChange={onTickedChange} />
      <Button variant="primary" disabled={!isTicked || isSigning} onClick={onSign}>
        {t(selectLabel(isSigning, 'payment.signing', 'payment.sign'))}
      </Button>
    </section>
  );
}
