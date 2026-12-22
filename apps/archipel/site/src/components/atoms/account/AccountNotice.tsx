import { cva } from 'class-variance-authority';
import { type LucideIcon, MailCheck } from 'lucide-react';

const notice = cva('text-left text-sm', {
  variants: {
    tone: {
      refusal: 'rounded-card border-l-4 border-red-800 bg-white/50 px-3 py-2 text-red-900',
      success: 'rounded-card border-sea text-ink border-l-4 bg-white/50 px-3 py-2',
      sent: 'rounded-panel bg-done-raised border-done-edge text-ink shadow-panel flex items-start gap-2.5 border-[1.5px] p-2.5',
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
