import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { SignInPanel } from './SignInPanel';

const BACK_ICON_SIZE_PX = 18;

interface SignInStepProps {
  readonly onBack: () => void;
  readonly onSignedIn?: () => void;
}

// @FollowsBlueprint organism-presentational
export function SignInStep({ onBack, onSignedIn }: SignInStepProps) {
  const { t } = useTranslation();
  return (
    <div data-under-back className="contents">
      <div>
        <Button size="small" onClick={onBack}>
          <Icon name="chevron-left" size={BACK_ICON_SIZE_PX} />
          {t('common.action.back')}
        </Button>
      </div>
      <ShrinkingGap />
      <SignInPanel place="account" onSignedIn={onSignedIn} />
    </div>
  );
}
