import { LongText } from './LongText';
import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';

export interface FocusCandidateCardProps {
  readonly title: string;
  readonly why: string | null;
  readonly rank: number | null;
  readonly horizon: string;
  readonly horizonLabel: string;
  readonly onToggle: () => void;
  readonly onHorizonChanged: (horizon: string) => void;
}

const WRAPPED_REASON_LENGTH = 110;

// @FollowsBlueprint molecule-presentational
export function FocusCandidateCard({
  title,
  why,
  rank,
  horizon,
  horizonLabel,
  onToggle,
  onHorizonChanged,
}: FocusCandidateCardProps): JSX.Element {
  const isKept = rank !== null;
  return (
    <li
      className={composeClassName(
        'rounded-lg border',
        isKept ? 'border-ink bg-surface-raised shadow-1' : 'border-line bg-surface',
      )}
    >
      <div className="flex flex-col max-h-40">
        <LongText
          title={title}
          whole={
            <>
              <p className="m-0 text-heading text-ink wrap-anywhere">{title}</p>
              <p className="mt-3 mb-0 text-reading text-ink">{why}</p>
            </>
          }
          titleLine={
            <button
              type="button"
              aria-pressed={isKept}
              onClick={onToggle}
              className="flex items-start gap-3 w-full min-h-13 px-3 py-(--room) text-left bg-transparent border-0 font-[inherit] text-[inherit] cursor-pointer"
            >
              <span
                aria-hidden="true"
                className={composeClassName(
                  'flex items-center justify-center shrink-0 size-7 rounded-full border text-caption font-semibold',
                  isKept ? 'bg-patina border-patina text-on-patina' : 'border-line-strong',
                )}
              >
                {rank}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-sm font-semibold text-ink wrap-anywhere short:leading-tight">
                  {title}
                </span>
                {why === null ? null : (
                  <span
                    className={composeClassName(
                      'block mt-0.5 text-caption text-ink-muted wrap-anywhere short:leading-tight',
                      why.length <= WRAPPED_REASON_LENGTH && 'line-clamp-2',
                    )}
                  >
                    {why}
                  </span>
                )}
              </span>
            </button>
          }
        />
      </div>
      {isKept ? (
        <label className="flex items-center gap-2 px-3 pb-(--room) pl-13 text-caption text-ink-muted">
          {horizonLabel}
          <input
            type="date"
            value={horizon}
            onChange={(event) => onHorizonChanged(event.target.value)}
            className="min-h-11 px-2 rounded-md border border-line bg-surface text-body-sm text-ink"
          />
        </label>
      ) : null}
    </li>
  );
}
