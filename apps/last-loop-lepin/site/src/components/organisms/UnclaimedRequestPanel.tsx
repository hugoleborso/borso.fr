import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { UnclaimedRequestDto } from '../../lib/unclaimed-request.utils';
import {
  isClaimable,
  selectClaimTimeLeftMs,
  selectShownClaimStatus,
} from '../../lib/unclaimed-request.utils';
import { Icon } from '../atoms/Icon';
import { ReceiptRow } from '../atoms/ReceiptRow';
import { Show } from '../atoms/Show';
import { selectUnclaimedStatusLabelKey } from './registration-status.core';
import type { ClaimFooter } from './shotgun-card.core';
import { formatMinutesAndSeconds, selectKindLabelKey } from './shotgun-card.core';

const FOOTER_BUTTON_CLASS =
  'flex min-h-12 shrink-0 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50';

interface UnclaimedRequestPanelProps {
  readonly unclaimedRequests: readonly UnclaimedRequestDto[];
  readonly nowMs: number;
  readonly footer: ClaimFooter;
  readonly isClaiming: boolean;
  readonly onClaim: () => void;
  readonly onSignIn: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function UnclaimedRequestPanel({
  unclaimedRequests,
  nowMs,
  footer,
  isClaiming,
  onClaim,
  onSignIn,
}: UnclaimedRequestPanelProps) {
  const { t } = useTranslation();
  return (
    <section
      className="flex min-h-0 in-[:has([data-refusal^='common.changed-meanwhile'])]:contents flex-col gap-3"
      data-testid="unclaimed-request"
    >
      <ul
        aria-label={t('shotgun.claim.list')}
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The receipts of the clicks are the one list of this screen, above a button that stays.
        className="m-0 flex min-h-[92px] in-[:has([data-refusal^='common.changed-meanwhile'])]:min-h-[48px] in-[:has([data-refusal^='common.changed-meanwhile'])]:shrink-[999] list-none flex-col gap-3 overflow-y-auto p-0"
      >
        {unclaimedRequests.map((unclaimedRequest) => (
          <li key={unclaimedRequest.requestId}>
            <dl className="m-0 flex flex-col border-2 border-ink bg-card px-4">
              <ReceiptRow
                label={t('shotgun.claim.kind')}
                value={t(selectKindLabelKey(unclaimedRequest.kind))}
              />
              <ReceiptRow
                label={t('shotgun.claim.status')}
                value={t(
                  selectUnclaimedStatusLabelKey(selectShownClaimStatus(unclaimedRequest, nowMs)),
                )}
              />
              {listPresent(unclaimedRequest.rank).map((rank) => (
                <ReceiptRow key="rank" label={t('shotgun.claim.rank')} value={String(rank)} />
              ))}
              {listPresent(unclaimedRequest.waitlistPosition).map((position) => (
                <ReceiptRow
                  key="waitlist-position"
                  label={t('shotgun.claim.waitlist-position')}
                  value={String(position)}
                />
              ))}
              <Show when={isClaimable(unclaimedRequest, nowMs)}>
                <ReceiptRow
                  label={t('shotgun.claim.time-left')}
                  value={formatMinutesAndSeconds(selectClaimTimeLeftMs(unclaimedRequest, nowMs))}
                />
              </Show>
            </dl>
          </li>
        ))}
      </ul>
      <Show when={footer === 'sign-in'}>
        <button type="button" onClick={onSignIn} className={FOOTER_BUTTON_CLASS}>
          {t('account.password.sign-in')}
          <Icon name="account" />
        </button>
      </Show>
      <Show when={footer === 'claim'}>
        <button
          type="button"
          disabled={isClaiming}
          onClick={onClaim}
          className={FOOTER_BUTTON_CLASS}
        >
          {t(selectLabel(isClaiming, 'shotgun.claim.submitting', 'shotgun.claim.submit'))}
          <Icon name="arrow-right" />
        </button>
      </Show>
    </section>
  );
}
