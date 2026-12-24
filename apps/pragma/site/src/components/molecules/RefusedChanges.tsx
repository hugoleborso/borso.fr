import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { RefusedChangeNotice, type RefusedChangeNoticeProps } from './RefusedChangeNotice';
import { RefusedChangePlace } from './RefusedChangePlace';
import { RefusalReason } from './RefusalReason';
import { hasRefusalReason, selectRefusalSentenceKey } from './refused-change.core';

export interface RefusedChangesProps extends Omit<RefusedChangeNoticeProps, 'change'> {
  readonly refused: readonly RefusedChangeNoticeProps['change'][];
}

const LIST_CLASS =
  'absolute inset-x-0 top-full max-h-[40dvh] divide-y divide-rule overscroll-contain overflow-y-auto border-y border-rule bg-danger-soft'; // eslint-disable-line borso/no-vertical-scroll-container -- the notice is fixed over the page, so the document scroll never reaches its end

// @FollowsBlueprint molecule-local-state
export function RefusedChanges({ refused, ...controls }: RefusedChangesProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isUnfolded, setIsUnfolded] = useState(false);
  const lines = refused.map((change) => (
    <RefusedChangeNotice key={change.key} change={change} {...controls} />
  ));
  const [first, ...others] = refused;
  if (first === undefined) return null;
  const isAlone = others.length === 0;
  const isReasonTold = isAlone && !isUnfolded && hasRefusalReason(first.refusedWith);
  return (
    <div>
      <div className="flex items-center gap-2 pr-1 pl-4">
        <p role="alert" className="m-0 min-w-0 flex-1 py-2">
          {isReasonTold ? (
            <RefusalReason answer={first.refusedWith} />
          ) : (
            <>
              {t(isUnfolded ? 'common.changesRefused' : selectRefusalSentenceKey(refused), {
                count: refused.length,
              })}{' '}
              {isAlone ? <RefusedChangePlace change={first} /> : null}
            </>
          )}
        </p>
        <Button
          variant="quiet"
          size="sm"
          icon={isUnfolded ? 'chevU' : 'chevD'}
          aria-expanded={isUnfolded}
          onClick={() => setIsUnfolded(!isUnfolded)}
        >
          {t(isUnfolded ? 'common.hideRefused' : 'common.showRefused')}
        </Button>
      </div>
      {isUnfolded ? <div className={LIST_CLASS}>{lines}</div> : null}
    </div>
  );
}
