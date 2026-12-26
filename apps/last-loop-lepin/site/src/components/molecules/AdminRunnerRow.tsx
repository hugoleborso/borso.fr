import type { ReactNode } from 'react';
import { initialsAvatar } from '../../lib/initials.utils';
import { InitialsAvatar } from '../atoms/InitialsAvatar';

interface AdminRunnerRowProps {
  readonly mark: string;
  readonly displayName: string;
  readonly detail: string;
  readonly actions?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function AdminRunnerRow({ mark, displayName, detail, actions }: AdminRunnerRowProps) {
  const avatar = initialsAvatar(displayName);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 short:gap-y-1 border-b border-line-soft px-4 py-2 short:py-1 last:border-b-0">
      <span className="w-8 shrink-0 font-mono text-[13px] tabular-nums text-ink-3">{mark}</span>
      <InitialsAvatar initials={avatar.initials} backgroundColor={avatar.backgroundColor} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="break-words font-medium leading-tight">{displayName}</span>
        <span className="break-words font-mono text-[12px] text-ink-2">{detail}</span>
      </div>
      <div className="flex basis-full items-center gap-2 empty:hidden sm:basis-auto">{actions}</div>
    </li>
  );
}
