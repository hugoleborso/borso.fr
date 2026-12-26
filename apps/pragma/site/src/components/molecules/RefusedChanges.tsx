import { watchShown } from '../../lib/page-visibility.adapter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { RefusedChangeActions } from './RefusedChangeActions';
import { RefusedChangeNotice, type RefusedChangeNoticeProps } from './RefusedChangeNotice';
import { RefusedChangePlace } from './RefusedChangePlace';
import { RefusalReason } from './RefusalReason';
import { useIsContentCut } from './cut-content.hook';
import { isCutBelow } from './cut-content.utils';
import { hasMoreToShow, hasRefusalReason, selectRefusalSentenceKey } from './refused-change.core';

export interface RefusedChangesProps extends Omit<
  RefusedChangeNoticeProps,
  'change' | 'isToldAbove'
> {
  readonly refused: readonly RefusedChangeNoticeProps['change'][];
}

const LIST_CLASS =
  'absolute inset-x-0 top-full max-h-[40dvh] divide-y divide-rule overscroll-contain overflow-y-auto border-y border-rule bg-danger-soft'; // eslint-disable-line borso/no-vertical-scroll-container -- the notice is fixed over the page, so the document scroll never reaches its end

// @FollowsBlueprint molecule-local-state
export function RefusedChanges({ refused, ...controls }: RefusedChangesProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isUnfolded, setIsUnfolded] = useState(false);
  const [message, setMessage] = useState<HTMLElement | null>(null);
  const isMessageCut = useIsContentCut(message, isCutBelow);
  const [first, ...others] = refused;
  if (first === undefined) return null;
  const isAlone = others.length === 0;
  const isWholeAbove = isAlone && !isMessageCut && !hasMoreToShow(first);
  const lines = refused.map((change) => (
    <RefusedChangeNotice
      key={change.key}
      change={change}
      isToldAbove={isAlone && !isMessageCut}
      {...controls}
    />
  ));
  const isReasonTold = isAlone && first.deleted === null && hasRefusalReason(first.refusedWith);
  return (
    <div
      ref={
        isAlone && first.deleted !== null
          ? watchShown(() => controls.onShown(first.key))
          : undefined
      }
    >
      <div className="flex items-center gap-2 pr-1 pl-4">
        <p role="alert" className="m-0 min-w-0 flex-1 py-2">
          {isReasonTold ? (
            <RefusalReason answer={first.refusedWith} />
          ) : (
            <span ref={setMessage} className="line-clamp-2">
              {t(selectRefusalSentenceKey(first, isAlone), {
                count: refused.length,
              })}{' '}
              {isAlone ? <RefusedChangePlace change={first} /> : null}
            </span>
          )}
        </p>
        {isWholeAbove ? (
          <RefusedChangeActions change={first} {...controls} />
        ) : (
          <Button
            variant="quiet"
            size="sm"
            icon={isUnfolded ? 'chevU' : 'chevD'}
            aria-expanded={isUnfolded}
            onClick={() => setIsUnfolded(!isUnfolded)}
          >
            {t('common.showRefused')}
          </Button>
        )}
      </div>
      {isUnfolded && !isWholeAbove ? <div className={LIST_CLASS}>{lines}</div> : null}
    </div>
  );
}
