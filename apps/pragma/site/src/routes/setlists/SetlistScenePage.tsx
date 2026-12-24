/** @Feature setlists */

import { findRow, indexRows, selectKnown } from '../../lib/found-row.utils';
import type { JSX, KeyboardEvent } from 'react';
import { useMemo, useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { resolveLineup } from '@domain/lineup.core';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { SceneStage } from '../../components/atoms/SceneStage';
import { SceneTitle } from '../../components/atoms/SceneTitle';
import { Button } from '../../components/atoms/Button';
import { Icon } from '../../components/atoms/Icon';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { SongNotes } from '../../components/molecules/SongNotes';
import { ChordChartSwitcher } from '../../components/organisms/ChordChartSwitcher';
import { ChordChartViewer } from '../../components/organisms/ChordChartViewer';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { SceneControls } from '../../components/organisms/SceneControls';
import { SceneTransitionPreview } from '../../components/organisms/SceneTransitionPreview';
import { SceneTransitionStrip } from '../../components/organisms/SceneTransitionStrip';
import { SceneTransport } from '../../components/organisms/SceneTransport';
import {
  attachSceneScrollBody,
  scrollSceneBodyToTop,
  startSceneAutoScroll,
  stopSceneAutoScroll,
} from '../../lib/scene-scroll.adapter';
import { useScenePreferences } from '../../lib/scene-preferences.store';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';
import { selectChordProCharts, selectChordProText } from '../catalog/chart-kind.utils';
import { useChartSwitch } from '../catalog/chart-switch.hook';
import { selectHeldInstrumentIds } from '../catalog/opening-chart.core';
import {
  buildSceneHeadline,
  buildScenePills,
  clampSceneIndex,
  computeSceneProgressPercent,
  formatScenePosition,
  resolveSceneIndex,
  selectSceneKeyCommand,
} from './setlist-scene.core';
import { useSceneSwipe } from './scene-swipe.hook';
import { useSceneTransitionCard } from './scene-transition-card.hook';
import { useSceneTransitionPreview } from './scene-transition.hook';

const FOCUS_WITHOUT_SCROLLING: FocusOptions = { preventScroll: true };

const NO_ROWS: readonly never[] = [];
const NO_LINEUP = {};
const CAPTION_CLASS = 'text-label tracking-[0.18em] uppercase text-stage-ink-dim m-0';

export function SetlistScenePage(): JSX.Element {
  const { setlistId } = useParams<{ setlistId: string }>();
  const { t } = useTranslation();
  if (setlistId === undefined) {
    return <p className="px-4 sm:px-9 py-4 sm:py-7 text-danger">{t('setlist.missingId')}</p>;
  }
  return <SetlistScene setlistId={setlistId} />;
}

// @FollowsBlueprint route-detail-page
function SetlistScene({ setlistId }: { readonly setlistId: string }): JSX.Element {
  const { t } = useTranslation();
  const returnTo = useReturnTo();
  const setlistQuery = useSetlist(setlistId);
  const entriesQuery = useSetlistEntries(setlistId);
  const songsQuery = useSongsList();
  const signedInMember = useSignedInMember();
  const instrumentsQuery = useInstrumentsList();
  const transitionCard = useSceneTransitionCard();

  const [index, setIndex] = useState(0);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);

  const setlistEntries = entriesQuery.data?.entries ?? NO_ROWS;
  const setlist = setlistQuery.data?.setlist ?? null;

  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);

  const currentIndex = clampSceneIndex(index, setlistEntries.length);
  const entry = setlistEntries[currentIndex];
  const foundSong = entry === undefined ? 'unread' : findRow(songsById, entry.songId);
  const song = selectKnown(foundSong);
  const preferences = useScenePreferences(entry?.songId);
  // eslint-disable-next-line borso/no-default-on-unread-data -- an unread instrument leaves its chart under the shared chart title
  const instruments = instrumentsQuery.data?.instruments ?? NO_ROWS;
  const chordProCharts = selectChordProCharts(song?.charts ?? NO_ROWS);
  const entryLineup = resolveLineup(
    song?.defaultLineup ?? NO_LINEUP,
    entry?.lineupOverride ?? null,
  );
  const chartSwitch = useChartSwitch(
    chordProCharts,
    selectHeldInstrumentIds(entryLineup, signedInMember.data),
    'setlist-scene',
    entry?.songId,
  );
  const transitionPreview = useSceneTransitionPreview({
    song,
    nextEntry: setlistEntries[currentIndex + 1],
    songsById,
    currentLineup: entryLineup,
    instruments: instrumentsQuery.data?.instruments,
  });
  const pills = useMemo(
    () => buildScenePills(setlistEntries, songsById, currentIndex),
    [setlistEntries, songsById, currentIndex],
  );

  const leaveScene = (): void => {
    stopSceneAutoScroll();
    returnTo(`/setlists/${setlistId}`);
  };

  const goToIndex = (nextIndex: number): void => {
    setIndex(clampSceneIndex(nextIndex, setlistEntries.length));
    chartSwitch.resetPick();
    scrollSceneBodyToTop();
  };

  const swipeHandlers = useSceneSwipe((command) =>
    goToIndex(resolveSceneIndex(command, currentIndex, setlistEntries.length)),
  );

  const readKey = (event: KeyboardEvent<HTMLDialogElement>): void => {
    const command = selectSceneKeyCommand(event.key);
    if (command === null) return;
    event.preventDefault();
    event.currentTarget.focus(FOCUS_WITHOUT_SCROLLING);
    goToIndex(resolveSceneIndex(command, currentIndex, setlistEntries.length));
  };

  const toggleAutoScroll = (): void => {
    if (isAutoScrolling) {
      stopSceneAutoScroll();
      setIsAutoScrolling(false);
      return;
    }
    startSceneAutoScroll(preferences.scrollSpeedPxPerSecond);
    setIsAutoScrolling(true);
  };

  const changeScrollSpeed = (delta: number): void => {
    const speed = preferences.saveScrollSpeed(preferences.scrollSpeedPxPerSecond + delta);
    if (isAutoScrolling) startSceneAutoScroll(speed);
  };

  if (selectReadOutcome([entriesQuery, setlistQuery, songsQuery]) === 'loading') {
    return <p className="px-9 py-7 text-ink-soft italic text-meta">{t('common.loading')}</p>;
  }

  if (setlist === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(setlistQuery.error, t('setlist.notFound'))}
        error={setlistQuery.error}
        backTo="/setlists"
        backLabel={t('setlist.title')}
      />
    );
  }

  const isSongGone = foundSong === 'gone';
  const isSongUnread = foundSong === 'unread';
  const headline = buildSceneHeadline(entry, song);
  const chordproText = selectChordProText(chordProCharts[chartSwitch.shownIndex]);
  const setlistName = selectSetlistDisplayName(setlist.name, t('setlist.untitled'));

  return (
    <SceneStage label={t('scene.title')} onClose={leaveScene} onKeyDown={readKey}>
      <FailureNotice place="in-scene" />
      <header className="shrink-0 flex flex-col gap-3 px-4 sm:px-8 pt-[calc(1rem+var(--top-inset))] pb-3 border-b border-stage-line sm:phone-landscape:flex-row sm:phone-landscape:items-center sm:phone-landscape:gap-4 sm:phone-landscape:px-4 sm:phone-landscape:pt-2 sm:phone-landscape:pb-2 lg:flex-row lg:items-center lg:gap-6">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Button
            variant="stage"
            size="sm"
            onClick={leaveScene}
            className="shrink-0 mt-0.5"
            icon="chevL"
          >
            {t('scene.leave')}
          </Button>
          <div className="min-w-0">
            <p className={CAPTION_CLASS}>
              {[
                ...(entriesQuery.data === undefined
                  ? []
                  : [formatScenePosition(currentIndex, setlistEntries.length)]),
                setlistName,
              ].join(' · ')}
            </p>
            <SceneTitle title={headline.title ?? (isSongGone ? t('scene.unknownSong') : '')} />
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-stage-ink-dim m-0 mt-1">
              {headline.artist === '' ? null : <span className="min-w-0">{headline.artist}</span>}
              {headline.tonalityLabel === null ? null : (
                <span className="font-mono text-stage-ink">{headline.tonalityLabel}</span>
              )}
              {headline.capo === null ? null : (
                <span className="font-mono">{t('scene.capo', { fret: headline.capo })}</span>
              )}
              {headline.energy === null ? null : (
                <span className="inline-flex items-center gap-1">
                  <Icon name="bolt" size="sm" />
                  {headline.energy}
                </span>
              )}
            </p>
            <ChordChartSwitcher
              charts={chordProCharts}
              instruments={instruments}
              shownIndex={chartSwitch.shownIndex}
              onPick={chartSwitch.pick}
              tone="stage"
              className="mt-2"
            />
          </div>
        </div>
        <SceneControls
          semitones={preferences.semitones}
          fontSizePx={preferences.fontSizePx}
          scrollSpeedPxPerSecond={preferences.scrollSpeedPxPerSecond}
          isAutoScrolling={isAutoScrolling}
          onTransposeBy={preferences.transposeBy}
          onZoomBy={preferences.zoomBy}
          onScrollSpeedBy={changeScrollSpeed}
          onToggleAutoScroll={toggleAutoScroll}
        />
      </header>

      <div className="shrink-0 h-0.5 bg-stage-line">
        <div
          className="h-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${computeSceneProgressPercent(currentIndex, setlistEntries.length)}%` }}
        />
      </div>

      <div
        ref={attachSceneScrollBody}
        data-text-viewer
        {...swipeHandlers}
        className="min-h-24 phone-landscape:min-h-16 flex-1 overflow-y-auto px-4 sm:px-10 py-5 sm:phone-landscape:py-2"
        style={{ fontSize: `${preferences.fontSizePx}px` }}
      >
        {setlistEntries.length === 0 ? (
          <p className="text-center font-display text-title text-stage-ink-dim py-20">
            {entriesQuery.data === undefined ? null : t('setlist.emptyList')}
          </p>
        ) : (
          <>
            {entry === undefined || entry.notes === '' ? null : (
              <p className="text-meta text-stage-ink-dim italic whitespace-pre-wrap mb-4">
                {entry.notes}
              </p>
            )}
            {song === undefined ? null : <SongNotes song={song} tone="dark" className="mb-5" />}
            {chordproText === null ? (
              <p className="text-center font-display text-title text-stage-ink-dim py-20">
                {isSongUnread ? null : t('scene.noChordpro')}
              </p>
            ) : (
              <ChordChartViewer
                source={chordproText}
                semitones={preferences.semitones}
                tone="dark"
              />
            )}
            {transitionPreview === null ? null : (
              <SceneTransitionPreview
                layout="card"
                cardRef={transitionCard.attachCard}
                className="mt-8"
                {...transitionPreview}
              />
            )}
          </>
        )}
      </div>

      <div className="sticky bottom-0 z-10 shrink-0 bg-stage-bg">
        {transitionPreview === null || transitionCard.isCardInView ? null : (
          <SceneTransitionStrip key={entry?.id} {...transitionPreview} />
        )}

        {setlistEntries.length === 0 ? null : (
          <SceneTransport
            pills={songsById === undefined ? NO_ROWS : pills}
            hasPrevious={currentIndex > 0}
            hasNext={currentIndex < setlistEntries.length - 1}
            onPrevious={() => goToIndex(currentIndex - 1)}
            onNext={() => goToIndex(currentIndex + 1)}
            onSelect={goToIndex}
          />
        )}
      </div>
    </SceneStage>
  );
}
