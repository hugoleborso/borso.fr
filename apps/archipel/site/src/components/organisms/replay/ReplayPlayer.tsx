import { clsx } from 'clsx';
import { buildSeatView } from '@domain/views/seat-view.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { PaperButton } from '@site/components/atoms/history/PaperButton';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { RecordLogLine } from '@site/components/molecules/replay/RecordLogLine';
import { ReplayControls } from '@site/components/molecules/replay/ReplayControls';
import { Board } from '@site/components/organisms/Board';
import { useReplayPlayback } from '@site/lib/replay/replay-playback.hook';
import type { ReplaySource } from '@site/lib/replay/replay-answer.core';
import { describeReplayRecord } from '@site/lib/replay/replay-record.core';
import {
  buildReplayTimeline,
  findTurnStart,
  readLastTurn,
  readStateAt,
  readTurnNumber,
} from '@site/lib/replay/replay-timeline.core';
import { Eye, Flag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  findNextMark,
  findSeat,
  listAppliedCountsAfterRevisions,
  listSeatColours,
  type ReplaySeat,
} from './replay-view.core';

interface ReplayPlayerProps {
  readonly source: ReplaySource;
  readonly seats: readonly ReplaySeat[];
  readonly keyRevisions: readonly number[];
  readonly onBack: () => void;
}

const IGNORE_ACTION = () => undefined;

// @FollowsBlueprint organism-presentational
export function ReplayPlayer({ source, seats, keyRevisions, onBack }: ReplayPlayerProps) {
  const { t } = useTranslation('replay');
  const timeline = useMemo(
    () => buildReplayTimeline(createInitialState(source.settings), source.records),
    [source],
  );
  const playback = useReplayPlayback(source.records.length);
  const [isPickingTurn, setIsPickingTurn] = useState(false);
  const state = useMemo(
    () => readStateAt(timeline, playback.applied),
    [timeline, playback.applied],
  );
  const view = useMemo(() => buildSeatView(state, { kind: 'replay' }), [state]);
  const seatColours = useMemo(() => listSeatColours(seats), [seats]);
  const marks = useMemo(
    () => listAppliedCountsAfterRevisions(source.records, keyRevisions),
    [source.records, keyRevisions],
  );
  const lastRecord = source.records[playback.applied - 1];
  const line = lastRecord === undefined ? null : describeReplayRecord(lastRecord);
  const lastTurn = readLastTurn(timeline);
  const turn = readTurnNumber(state);
  const nextMark = findNextMark(marks, playback.applied);
  const seek = (applied: number) => {
    playback.pause();
    playback.seek(applied);
  };
  return (
    <main className="bg-parchment text-ink pt-safe pb-safe flex h-dvh flex-col gap-2 overflow-hidden px-2">
      <ScreenHeader
        title={t('title')}
        backLabel={t('back')}
        onBack={onBack}
        action={
          <PaperButton
            label={t('turn.open', { turn, total: lastTurn })}
            onClick={() => setIsPickingTurn(!isPickingTurn)}
          >
            <Eye aria-hidden="true" className="size-5" />
            <span className="font-display text-sm">
              {t('turn.short', { turn, total: lastTurn })}
            </span>
          </PaperButton>
        }
      />
      {isPickingTurn ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const picked = Number(new FormData(event.currentTarget).get('turn'));
            seek(findTurnStart(timeline, picked));
            setIsPickingTurn(false);
          }}
        >
          <label className="font-display flex flex-1 items-center gap-2 text-sm">
            {t('turn.label')}
            <input
              name="turn"
              type="number"
              inputMode="numeric"
              min={0}
              max={lastTurn}
              defaultValue={turn}
              className="bg-parchment-light border-parchment-edge rounded-panel h-11 w-20 border-[1.5px] px-2 text-base"
            />
          </label>
          <button
            type="submit"
            className={clsx(RAISED_BUTTON_CLASS_BY_TONE.go, 'rounded-panel h-11 px-4')}
          >
            {t('turn.go')}
          </button>
        </form>
      ) : null}
      <div className="bg-table rounded-panel border-parchment-edge min-h-0 flex-1 overflow-hidden border-[3px]">
        <Board view={view} onAction={IGNORE_ACTION} seatColours={seatColours} />
      </div>
      <div className="flex gap-2">
        <RecordLogLine line={line} seat={findSeat(seats, line?.seat ?? null)} />
        <PaperButton
          label={t('nextMoment')}
          isDisabled={nextMark === null}
          onClick={() => {
            if (nextMark !== null) seek(nextMark);
          }}
        >
          <Flag aria-hidden="true" className="size-5" />
        </PaperButton>
      </div>
      <ReplayControls
        applied={playback.applied}
        recordCount={source.records.length}
        marks={marks}
        isPlaying={playback.isPlaying}
        speed={playback.speed}
        onSeek={seek}
        onPlay={playback.play}
        onPause={playback.pause}
        onCycleSpeed={playback.cycleSpeed}
      />
    </main>
  );
}
