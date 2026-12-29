import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ShareLinkOutcome, shareLink } from '../../lib/share-link.utils';
import { Icon } from '../atoms/Icon';

type ShareLinkState = ShareLinkOutcome | 'idle';

const LABEL_KEY_BY_STATE = {
  idle: 'share-link.share',
  shared: 'share-link.share',
  dismissed: 'share-link.share',
  copied: 'share-link.copied',
  failed: 'share-link.failed',
} as const satisfies Readonly<Record<ShareLinkState, string>>;

interface ShareLinkButtonProps {
  readonly title: string;
  readonly url: string;
}

// @FollowsBlueprint molecule-view-selector
export function ShareLinkButton({ title, url }: ShareLinkButtonProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<ShareLinkState>('idle');

  return (
    <button
      type="button"
      className="flex min-h-12 short:min-h-11 w-full items-center justify-between gap-2 border-2 border-ink bg-bg-elev px-3 font-mono text-[12px] font-semibold uppercase tracking-[0.08em] text-ink"
      onClick={() => {
        void shareLink(globalThis.navigator, { title, url }).then(setState);
      }}
    >
      <span aria-live="polite">{t(LABEL_KEY_BY_STATE[state])}</span>
      <Icon name="share" size={18} />
    </button>
  );
}
