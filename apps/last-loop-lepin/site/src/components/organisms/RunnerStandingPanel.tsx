import { useTranslation } from 'react-i18next';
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
import { WhenRead } from '../molecules/WhenRead';
import { buildRunnerFocus, type LoopFinish, type RunnerFocusInputs } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';

const OUT_TITLE_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-title.did-not-finish',
  finisher: 'runner-profile.out-title.did-not-finish',
  'did-not-finish': 'runner-profile.out-title.did-not-finish',
  'did-not-start': 'runner-profile.out-title.did-not-start',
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
  readonly liveEditionSlug: string;
  readonly isRaceOver: boolean;
  readonly edition: RaceEditionDto | null;
  readonly stations: readonly StationDto[];
  readonly passages: readonly StationPassageDto[];
  readonly loopFinishes: readonly LoopFinish[];
  readonly nowMs: number;
  readonly isPositionRead: boolean;
}

// @FollowsBlueprint organism-presentational
export function RunnerStandingPanel({
  entry,
  rank,
  liveEditionSlug,
  isRaceOver,
  edition,
  stations,
  passages,
  loopFinishes,
  nowMs,
  isPositionRead,
}: RunnerStandingPanelProps) {
  const { t } = useTranslation();
  const standing = selectStanding(entry.status, isRaceOver);
  return (
    <div className="flex shrink-0 flex-col gap-3 short:gap-1.5">
      <Show when={isOutStanding(standing)}>
        <section className="flex border-2 border-ink bg-card">
          <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3 short:py-1.5">
            <span className={SECTION_LABEL_CLASS}>{t(OUT_TITLE_KEY_BY_KIND[standing.kind])}</span>
            <strong className="font-display type-44 font-black uppercase leading-tight text-rust">
              {t(OUT_CODE_KEY_BY_KIND[standing.kind])}
            </strong>
            <span className="font-mono text-[12px] uppercase text-ink-3">
              {t(OUT_REASON_KEY_BY_REASON[selectRunnerOutReason(entry.status)], {
                loop: standing.loopIndex,
              })}
            </span>
          </div>
          <div className="flex w-min min-w-[min(30%,120px)] shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-ink bg-rust px-2 py-3 text-paper">
            <span className="text-center font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              {t('runner-profile.final-rank')}
            </span>
            <strong className="text-center font-display type-40 font-black leading-none">
              {rank}
            </strong>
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
              className="flex flex-col gap-3 short:gap-1.5 border-2 border-ink bg-card px-4 py-3 short:py-1.5"
            >
              <h2 className={SECTION_LABEL_CLASS}>{t('runner-profile.position')}</h2>
              <WhenRead isRead={isPositionRead}>
                <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
              </WhenRead>
            </section>
          );
        })}
      </Show>
    </div>
  );
}
