import { cva } from 'class-variance-authority';

const notice = cva('rounded-card border-l-4 bg-white/50 px-3 py-2 text-left text-sm', {
  variants: {
    tone: {
      refusal: 'border-red-800 text-red-900',
      success: 'border-sea text-ink',
    },
  },
});

interface AccountNoticeProps {
  readonly tone: 'refusal' | 'success';
  readonly children: string;
}

const ROLE_BY_TONE = { refusal: 'alert', success: 'status' } as const;

// @FollowsBlueprint atom-variant
export function AccountNotice({ tone, children }: AccountNoticeProps) {
  return (
    <p role={ROLE_BY_TONE[tone]} className={notice({ tone })}>
      {children}
    </p>
  );
}
