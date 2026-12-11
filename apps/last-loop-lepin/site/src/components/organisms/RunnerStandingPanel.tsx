import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RaceEditionDto, StationDto, StationPassageDto } from '../../lib/race.types';
import { isShowingLivePosition, selectRunnerStanding } from '../../routes/runner-profile.core';
import { Show } from '../atoms/Show';
import { buildRunnerFocus, type LoopFinish, type RunnerFocusInputs } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';
import { nameTimelineNode, selectLastSighting } from './station-timeline.core';

const STANDING_KEY_BY_KIND = {
  'in-race': 'runner-profile.standing.in-race',
  'did-not-finish': 'runner-profile.standing.did-not-finish',
  'did-not-start': 'runner-profile.standing.did-not-start',
} as const;

const OUT_TITLE_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-title.did-not-finish',
  'did-not-finish': 'runner-profile.out-title.did-not-finish',
  'did-not-start': 'runner-profile.out-title.did-not-start',
} as const;

const OUT_REASON_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-reason.did-not-finish',
  'did-not-finish': 'runner-profile.out-reason.did-not-finish',
  'did-not-start': 'runner-profile.out-reason.did-not-start',
} as const;

const SECTION_LABEL_CLASS =
  'm-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3';

interface RunnerStandingPanelProps {
  readonly entry: RunnerFocusInputs['entry'];
  readonly rank: string;
  readonly validatedCount: number;
  readonly liveEditionSlug: string;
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
  edition,
  stations,
  passages,
  loopFinishes,
  nowMs,
}: RunnerStandingPanelProps) {
  const { t } = useTranslation();
  const standing = selectRunnerStanding(entry.status);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="border-2 border-ink bg-ink px-3 py-1 font-mono text-[12px] font-semibold uppercase text-paper">
          {t(STANDING_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
        </span>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          {t('runner-profile.validated-count', { count: validatedCount })}
        </span>
      </div>
      <Show when={standing.kind !== 'in-race'}>
        <section className="flex items-center justify-between gap-4 border-2 border-rust bg-card p-4">
          <div className="flex flex-col gap-1">
            <strong className="font-display text-[22px] font-black uppercase text-rust">
              {t(OUT_TITLE_KEY_BY_KIND[standing.kind])}
            </strong>
            <span className="font-mono text-[12px] text-ink-3">
              {t(OUT_REASON_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
            </span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className={SECTION_LABEL_CLASS}>{t('runner-profile.final-rank')}</span>
            <strong className="font-display text-[28px] font-black">{rank}</strong>
          </div>
        </section>
      </Show>
      <Show when={isShowingLivePosition(standing, liveEditionSlug)}>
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
