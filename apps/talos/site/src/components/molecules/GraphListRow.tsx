import { LongText } from './LongText';
import type { JSX, ReactNode } from 'react';
import { composeClassName } from '../atoms/class-name.utils';

export interface GraphListRowProps {
  readonly leading?: ReactNode;
  readonly title: ReactNode;
  readonly detail?: string;
  readonly isMuted?: boolean;
  readonly onSelect: () => void;
}

// @FollowsBlueprint molecule-presentational
export function GraphListRow({
  leading,
  title,
  detail,
  isMuted = false,
  onSelect,
}: GraphListRowProps): JSX.Element {
  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex flex-col max-h-28">
        <LongText
          title={detail ?? ''}
          whole={<p className="m-0 text-reading wrap-anywhere">{title}</p>}
          titleLine={
            <button
              type="button"
              onClick={onSelect}
              className="flex items-center gap-2.5 w-full min-h-11 py-2 text-left bg-transparent border-0 font-[inherit] cursor-pointer"
            >
              {leading === undefined ? null : (
                <span className="flex max-h-22 shrink-0 items-center gap-2.5 self-stretch">
                  {leading}
                </span>
              )}
              <span
                className={composeClassName(
                  'min-w-0 flex-1',
                  isMuted ? 'text-ink-faint' : 'text-ink',
                )}
              >
                <span className="text-body-sm line-clamp-6">{title}</span>
                {detail === undefined ? null : (
                  <span className="block mt-0.5 text-caption text-ink-muted">{detail}</span>
                )}
              </span>
            </button>
          }
        />
      </div>
    </li>
  );
}
