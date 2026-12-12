import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type {
  OutReasonDto,
  RaceEditionDto,
  StationDto,
  StationPassageDto,
} from '../../lib/race.types';
import { selectRunnerOutReason } from '../../lib/runner-status.utils';
import {
  isOutStanding,
  isShowingLivePosition,
  selectStanding,
} from '../../routes/runner-profile.core';
import { Show } from '../atoms/Show';
import { buildRunnerFocus, type LoopFinish, type RunnerFocusInputs } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';
import { nameTimelineNode, selectLastSighting } from './station-timeline.core';

const STANDING_KEY_BY_KIND = {
  'in-race': 'runner-profile.standing.in-race',
  finisher: 'runner-profile.standing.finisher',
  'did-not-finish': 'runner-profile.standing.did-not-finish',
  'did-not-start': 'runner-profile.standing.did-not-start',
} as const;

const OUT_TITLE_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-title.did-not-finish',
  finisher: 'runner-profile.out-title.did-not-finish',
  'did-not-finish': 'runner-profile.out-title.did-not-finish',
  'did-not-start': 'runner-profile.out-title.did-not-start',
} as const;

const BADGE_CLASS_BY_KIND = {
  'in-race': 'border-ink bg-ink',
  finisher: 'border-forest bg-forest',
  'did-not-finish': 'border-rust bg-rust',
  'did-not-start': 'border-rust bg-rust',
} as const;

const OUT_CODE_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-code.did-not-finish',
  finisher: 'runner-profile.out-code.did-not-finish',
  'did-not-finish': 'runner-profile.out-code.did-not-finish',
  'did-not-start': 'runner-profile.out-code.did-not-start',
} as const;

const OUT_REASON_KEY_BY_REASON = {
  late: 'runner-profile.out-reason.late',
  manual: 'runner-profile.out-reason.withdrew',
  'did-not-start': 'runner-profile.out-reason.did-not-start',
} as const satisfies Readonly<Record<OutReasonDto, string>>;

const SECTION_LABEL_CLASS =
  'm-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3';

interface RunnerStandingPanelProps {
  readonly entry: RunnerFocusInputs['entry'];
  readonly rank: string;
  readonly validatedCount: number;
  readonly liveEditionSlug: string;
  readonly isRaceOver: boolean;
  readonly edition: RaceEditionDto | null;
  readonly stations: readonly StationDto[];
  readonly passages: readonly StationPassageDto[];
  readonly loopFinishes: readonly LoopFinish[];
  readonly nowMs: number;
}

// @FollowsBlueprint organism-presentational
export function RunnerStandingPanel({
  entry,
  rank,
  validatedCount,
  liveEditionSlug,
  isRaceOver,
  edition,
  stations,
  passages,
  loopFinishes,
  nowMs,
}: RunnerStandingPanelProps) {
  const { t } = useTranslation();
  const standing = selectStanding(entry.status, isRaceOver);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={clsx(
            'border-2 px-3 py-1 font-mono text-[12px] font-semibold uppercase text-paper',
            BADGE_CLASS_BY_KIND[standing.kind],
          )}
        >
          {t(STANDING_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
        </span>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          {t('runner-profile.validated-count', { count: validatedCount })}
        </span>
      </div>
      <Show when={isOutStanding(standing)}>
        <section className="flex border-2 border-ink bg-card">
          <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
            <span className={SECTION_LABEL_CLASS}>{t(OUT_TITLE_KEY_BY_KIND[standing.kind])}</span>
            <strong className="font-display text-[56px] font-black uppercase leading-[0.9] text-rust">
              {t(OUT_CODE_KEY_BY_KIND[standing.kind])}
            </strong>
            <span className="font-mono text-[12px] uppercase text-ink-3">
              {t(OUT_REASON_KEY_BY_REASON[selectRunnerOutReason(entry.status)], {
                loop: standing.loopIndex,
              })}
            </span>
          </div>
          <div className="flex w-[30%] max-w-[120px] shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-ink bg-rust p-3 text-paper">
            <span className="text-center font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              {t('runner-profile.final-rank')}
            </span>
            <strong className="font-display text-[40px] font-black leading-none">{rank}</strong>
          </div>
        </section>
      </Show>
      <Show when={isShowingLivePosition(standing, liveEditionSlug, isRaceOver)}>
        {listPresent(edition).map((liveEdition) => {
          const focus = buildRunnerFocus({
            edition: liveEdition,
            entry,
            stations,
            passages,
            loopFinishes,
            nowMs,
          });
          return (
            <section
              key={liveEdition.slug}
              className="flex flex-col gap-3 border-2 border-ink bg-card p-4"
            >
              <h2 className={SECTION_LABEL_CLASS}>{t('runner-profile.position')}</h2>
              <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
              {listPresent(selectLastSighting(focus.nodes)).map((node) => (
                <p key={node.key} className="m-0 font-mono text-[12px] text-ink-3">
                  {t('runner-profile.last-seen', {
                    place: nameTimelineNode(node, t),
                    time: formatHourMinute(new Date(node.passedAt ?? 0)),
                  })}
                </p>
              ))}
            </section>
          );
        })}
      </Show>
    </div>
  );
}
