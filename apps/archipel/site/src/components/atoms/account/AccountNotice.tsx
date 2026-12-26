import { cva } from 'class-variance-authority';
import { type LucideIcon, MailCheck } from 'lucide-react';

const notice = cva('text-left text-sm', {
  variants: {
    tone: {
      refusal:
        'rounded-card border border-red-800/40 bg-white/50 px-3 py-2 short:py-1 text-red-900',
      success: 'rounded-card border-sea/50 text-ink border bg-white/50 px-3 py-2 short:py-1',
      sent: 'rounded-panel bg-done-raised text-ink shadow-panel flex items-start gap-2.5 p-3',
    },
  },
});

interface AccountNoticeProps {
  readonly tone: 'refusal' | 'success' | 'sent';
  readonly children: string;
}

const ROLE_BY_TONE = { refusal: 'alert', success: 'status', sent: 'status' } as const;

const ICON_BY_TONE: Readonly<Record<AccountNoticeProps['tone'], LucideIcon | null>> = {
  refusal: null,
  success: null,
  sent: MailCheck,
};

// @FollowsBlueprint atom-variant
export function AccountNotice({ tone, children }: AccountNoticeProps) {
  const Icon = ICON_BY_TONE[tone];
  return (
    <p role={ROLE_BY_TONE[tone]} className={notice({ tone })}>
      {Icon === null ? null : (
        <Icon aria-hidden="true" className="text-done-icon size-6 shrink-0" />
      )}
      {children}
    </p>
  );
}
