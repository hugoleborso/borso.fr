import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '../atoms/Card';
import { Show } from '../atoms/Show';

interface RaceReadStateProps {
  readonly isReading: boolean;
  readonly hasFailed: boolean;
}

// @FollowsBlueprint branchless-render
export function RaceReadState({ isReading, hasFailed }: RaceReadStateProps) {
  const { t } = useTranslation();
  return (
    <>
      <Show when={isReading}>
        <p className="m-0 p-4 text-ink-3 sm:p-6">{t('common.loading')}</p>
      </Show>
      <Show when={hasFailed}>
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <Card>
            <CardBody className="font-mono text-[12px] text-danger">
              {t('spectator.server-unreachable')}
            </CardBody>
          </Card>
        </div>
      </Show>
    </>
  );
}
