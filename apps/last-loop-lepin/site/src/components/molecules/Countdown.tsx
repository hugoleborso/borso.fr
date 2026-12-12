import { useSyncExternalStore } from 'react';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock-store';
import { FlapDigit } from '../atoms/FlapDigit';
import { Show } from '../atoms/Show';
import { useTranslation } from 'react-i18next';
import { type CountdownFormat, projectCountdownDisplay } from './countdown.utils';

const SEPARATOR_KEY_BY_FORMAT = {
  'MM:SS': 'countdown.separator',
  'HH:MM': 'countdown.separator',
  'DD:HH': 'countdown.unit.days',
} as const satisfies Readonly<Record<CountdownFormat, string>>;

const SUFFIX_KEYS_BY_FORMAT: Readonly<Record<CountdownFormat, readonly 'countdown.unit.hours'[]>> =
  { 'MM:SS': [], 'HH:MM': [], 'DD:HH': ['countdown.unit.hours'] };

type CountdownCaptionKey = 'countdown.format.minutes-seconds' | 'countdown.format.hours-minutes';

const CAPTION_KEYS_BY_FORMAT: Readonly<Record<CountdownFormat, readonly CountdownCaptionKey[]>> = {
  'MM:SS': ['countdown.format.minutes-seconds'],
  'HH:MM': ['countdown.format.hours-minutes'],
  'DD:HH': [],
};

const UNIT_CLASS =
  'font-mono text-[clamp(28px,7vw,56px)] leading-none text-ink-mute translate-y-[-6%]';

interface CountdownProps {
  readonly targetEpochMs: number;
  readonly label: string;
}

/**
 * @Blueprint molecule-clock-subscriber
 * @BlueprintName Molecule Reading The Shared Clock
 * @BlueprintUsage Use for a component whose display has to advance with wall clock time rather than with a data refetch.
 * @BlueprintDescription Reads the shared clock through `useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime)`, with all three arguments module level constants from `clock-store.ts` so a new function identity never resubscribes on a render. The tick is a number, and every digit on screen comes from `projectCountdownDisplay`, a pure covered projection, so the component holds no timer and no effect.
 */
export function Countdown({ targetEpochMs, label }: CountdownProps) {
  const { t } = useTranslation();
  const now = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const display = projectCountdownDisplay(targetEpochMs - now);
  const separator = t(SEPARATOR_KEY_BY_FORMAT[display.format]);
  const suffixes = SUFFIX_KEYS_BY_FORMAT[display.format].map((key) => t(key));
  const captions = CAPTION_KEYS_BY_FORMAT[display.format].map((key) => t(key));
  const accessibleValue = [
    display.leftDigits.join(''),
    separator,
    display.rightDigits.join(''),
    ...suffixes,
    ...captions,
  ].join(' ');
  return (
    <div
      className="flex flex-col items-center gap-3 py-3 text-center font-mono tabular-nums text-[clamp(28px,8vw,56px)] font-bold text-ink [overflow-wrap:anywhere]"
      role="timer"
      aria-live="off"
    >
      <Show when={label.length > 0}>
        <small className="block text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
          {label}
        </small>
      </Show>
      <div
        className="flex flex-wrap items-center justify-center gap-3"
        role="img"
        aria-label={`${label} ${accessibleValue}`.trim()}
      >
        <span className="flex gap-2">
          {display.leftDigits.map((digit, index) => (
            <FlapDigit key={`left-${index}`} digit={digit} />
          ))}
        </span>
        <span className={UNIT_CLASS} aria-hidden>
          {separator}
        </span>
        <span className="flex gap-2">
          {display.rightDigits.map((digit, index) => (
            <FlapDigit key={`right-${index}`} digit={digit} />
          ))}
        </span>
        {suffixes.map((suffix) => (
          <span key={suffix} className={UNIT_CLASS} aria-hidden>
            {suffix}
          </span>
        ))}
      </div>
      {captions.map((caption) => (
        <small
          key={caption}
          className="block font-mono tabular-nums text-[11px] font-medium uppercase tracking-[0.18em] text-ink-3"
          aria-hidden
        >
          {caption}
        </small>
      ))}
    </div>
  );
}
