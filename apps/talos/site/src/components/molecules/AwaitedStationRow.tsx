import { LongText } from './LongText';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { MeanderRail, type MeanderRailProps } from '../atoms/MeanderRail';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface AwaitedStationRowProps {
  readonly href: string;
  readonly lead: string | null;
  readonly text: string;
  readonly waitingLine: string;
  readonly rail: MeanderRailProps;
  readonly onLongPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function AwaitedStationRow({
  href,
  lead,
  text,
  waitingLine,
  rail,
  onLongPress,
}: AwaitedStationRowProps): JSX.Element {
  const press = usePressGesture({ onLongPress });
  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex flex-col max-h-32">
        <LongText
          title={text}
          whole={<p className="m-0 text-reading wrap-anywhere">{text}</p>}
          titleLine={
            <Link
              to={href}
              {...press.handlers}
              className={composeClassName(
                'relative flex items-start gap-1 min-h-13 text-ink-muted no-underline',
                PRESSABLE_CLASS_NAME,
              )}
            >
              <MeanderRail {...rail} />
              <span className="relative flex items-center justify-center w-11 h-11 shrink-0">
                <span
                  data-awaited-station=""
                  className="w-[22px] h-[22px] rounded-full border-2 border-dashed border-line-strong bg-surface"
                />
              </span>
              <span className="min-w-0 flex-1 py-3 pr-2">
                <span className="block text-body-sm wrap-anywhere">
                  {lead === null ? null : (
                    <>
                      <span className="font-semibold">{lead}</span>
                      <span aria-hidden="true"> · </span>
                    </>
                  )}
                  {text}
                </span>
                <span className="block mt-0.5 text-caption">{waitingLine}</span>
              </span>
            </Link>
          }
        />
      </div>
    </li>
  );
}
