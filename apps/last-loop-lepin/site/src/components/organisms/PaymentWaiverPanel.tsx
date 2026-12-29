import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { describeWaiverSigning, type RegistrationErrorKey } from './registration-status.core';
import { WaiverConsent } from './WaiverConsent';

interface PaymentWaiverPanelProps {
  readonly isTicked: boolean;
  readonly onTickedChange: (isTicked: boolean) => void;
  readonly isSigning: boolean;
  readonly failure: RegistrationErrorKey | null;
  readonly onSign: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentWaiverPanel({
  isTicked,
  onTickedChange,
  isSigning,
  failure,
  onSign,
}: PaymentWaiverPanelProps) {
  const { t } = useTranslation();
  const signing = describeWaiverSigning(isTicked, isSigning);
  return (
    <section className="flex flex-col gap-3">
      <WaiverConsent id="payment-waiver" isChecked={isTicked} onCheckedChange={onTickedChange} />
      <Button variant="primary" disabled={!signing.canSign} onClick={onSign}>
        {t(signing.labelKey)}
      </Button>
      {listPresent(failure).map((key) => (
        <ErrorText key={key}>{t(key)}</ErrorText>
      ))}
    </section>
  );
}
