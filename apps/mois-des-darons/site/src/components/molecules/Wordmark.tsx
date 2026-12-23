import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { LabelTape } from '../atoms/LabelTape';

const PAINTED_OUTLINE_WIDTH = 0.8;

// @FollowsBlueprint molecule-presentational
export function Wordmark() {
  const { t } = useTranslation();
  return (
    <div className="relative mx-auto h-60 w-full max-w-sm">
      <Icon
        name="wrench"
        className="absolute -top-1 right-0 size-32 rotate-90 text-bottle/60 [stroke-dasharray:1.4_1]"
        strokeWidth={PAINTED_OUTLINE_WIDTH}
      />
      <Icon
        name="hammer"
        className="absolute bottom-0 left-1 size-32 -rotate-90 text-bottle/60 [stroke-dasharray:1.4_1]"
        strokeWidth={PAINTED_OUTLINE_WIDTH}
      />
      <h1>
        <span className="absolute top-3 left-3">
          <LabelTape size="lg" tilt="left">
            {t('wordmark.top')}
          </LabelTape>
        </span>{' '}
        <span className="absolute top-16 left-1/2 -translate-x-1/2">
          <LabelTape size="xl" tilt="left">
            {t('wordmark.main')}
          </LabelTape>
        </span>
      </h1>
      <span className="absolute right-3 bottom-7">
        <LabelTape size="md" tone="mustard" tilt="right">
          {t('wordmark.month')}
        </LabelTape>
      </span>
    </div>
  );
}
