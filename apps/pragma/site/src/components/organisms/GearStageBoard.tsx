/** @Feature sessions */

import { FailureNotice } from './FailureNotice';
import { type JSX, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import stageCables from '../../assets/stage-cables.json';
import { useCopyText } from '../../lib/copy-text.hook';
import { createMovableHost } from '../../lib/movable-host.adapter';
import type { GearItemChange, GearItemRecord } from '../../lib/queries/gear-items.queries';
import { createStageBridge } from '../../lib/stage-bridge.adapter';
import { measureCableMetres } from '../../lib/stage-cable-path.core';
import { findStageCable } from '../../lib/stage-wiring.core';
import {
  findConsoleNote,
  findSelectedItem,
  formatChannelSheet,
  keepHolderOfTile,
  listChannelRows,
  listConnectedItems,
  listHolderTiles,
  listStageLabels,
  listStageRows,
  selectStageFocus,
  selectStageScenery,
  type StageLayer,
  type StageLayers,
  type StageMember,
} from '../../routes/sessions/gear-stage.core';
import type { StageFullScreen } from '../../routes/sessions/stage-full-screen.hook';
import { useStageSelection } from '../../routes/sessions/stage-selection.hook';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { IconButton } from '../atoms/IconButton';
import { EmptyState } from '../molecules/EmptyState';
import { HolderTileGroup } from '../molecules/HolderTileGroup';
import {
  BREAKPOINT_STAGE_ALONE,
  useIsMediaQueryMatching,
} from '../molecules/media-query-matching.hook';
import type { PageHeaderBack } from '../molecules/PageHeader';
import { PinnedControls } from '../atoms/PinnedControls';
import { SceneStage } from '../atoms/SceneStage';
import { type SectionTab, SectionTabs } from '../molecules/SectionTabs';
import { StageChannelList } from '../molecules/StageChannelList';
import { StageGearRow } from '../molecules/StageGearRow';
import { ConcertStage, type StageLoad } from './ConcertStage';
import { StageItemCard } from './StageItemCard';

export interface GearStageBoardProps {
  readonly items: readonly GearItemRecord[];
  readonly members: readonly StageMember[];
  readonly venueName: string | null;
  readonly back: PageHeaderBack;
  readonly pinnedArea: HTMLElement | null;
  readonly fullScreen: StageFullScreen;
  readonly settleSheetIn: (slot: HTMLElement | null) => void;
  readonly onChange: (change: Omit<GearItemChange, 'sessionId'>) => void;
  readonly onOpenSheet: (item: GearItemRecord | null) => void;
}

type StageTab = 'stage' | 'gear' | 'channels';

type StageLayout = 'alone' | 'beside';

const BOARD_CLASS_BY_LAYOUT = {
  alone: 'flex flex-1 flex-col',
  beside:
    'lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6 stage-landscape:grid stage-landscape:grid-cols-[minmax(0,1fr)_calc(20rem+env(safe-area-inset-right))]',
} as const satisfies Readonly<Record<StageLayout, string>>;
const STAGE_CLASS_BY_LAYOUT = {
  alone: 'flex flex-1 flex-col',
  beside:
    'sticky z-10 self-start lg:top-[calc(var(--below-page-header)+1rem)] lg:h-[calc(100svh-var(--below-page-header)-4.25rem)] lg:[html:has([data-top-strip])_&]:h-[calc(100svh-var(--below-page-header)-7.25rem)] stage-landscape:top-(--failure-notice-height,0px) stage-landscape:h-(--screen-height)',
} as const satisfies Readonly<Record<StageLayout, string>>;
const COLUMN_CLASS =
  'flex min-w-0 flex-col gap-3 px-4 py-2 in-data-fits-screen:min-h-0 lg:px-0 lg:py-0 stage-landscape:pr-[calc(1rem+env(safe-area-inset-right))]';
const CARD_COLUMN_CLASS =
  'sticky top-[calc(var(--below-page-header)+1rem)] flex max-h-[calc(100svh-var(--below-page-header)-4.25rem)] min-w-0 flex-col self-start';
const GEAR_LIST_CLASS =
  'relative m-0 list-none p-0 in-data-fits-screen:min-h-11 in-data-fits-screen:overflow-y-auto in-data-fits-screen:overscroll-contain stage-landscape:overscroll-auto!'; // eslint-disable-line borso/no-vertical-scroll-container -- the gear items are one list of like rows, the only thing that scrolls on this screen
const FULL_SCREEN_STAGE_CLASS =
  'flex min-h-0 min-w-0 flex-1 flex-col portrait:min-h-[calc(11.875rem+env(safe-area-inset-top))]';
const FULL_SCREEN_CARD_CLASS =
  'flex max-h-3/5 min-h-0 flex-col bg-paper px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-ink ' +
  'landscape:max-h-none landscape:shrink-0 landscape:w-[calc(20rem+env(safe-area-inset-right))] landscape:pt-[calc(0.5rem+env(safe-area-inset-top))] landscape:pr-[calc(1rem+env(safe-area-inset-right))] landscape:lg:w-96';
const PINNED_COLUMN_TOP_CLASS =
  'sticky z-10 flex flex-col gap-3 bg-paper pb-2 lg:top-(--below-page-header) stage-landscape:top-(--failure-notice-height,0px)';
const EVERY_LAYER: StageLayers = { cables: true, names: true, musicians: true };

// @FollowsBlueprint organism-presentational
export function GearStageBoard(props: GearStageBoardProps): JSX.Element {
  const { items, members, fullScreen, onChange, onOpenSheet } = props;
  const { isFullScreen, isPickVisit } = fullScreen;
  const { t } = useTranslation();
  const selection = useStageSelection(fullScreen);
  const { selectedKey, isCardOnlyFullScreen } = selection;
  const [pickedHolderKey, setPickedHolderKey] = useState<string | null>(null);
  const holderTiles = listHolderTiles(items, members);
  const holderKey = keepHolderOfTile(holderTiles, pickedHolderKey);
  const [isInstalledHidden, setIsInstalledHidden] = useState(false);
  const isStageAlone = useIsMediaQueryMatching(BREAKPOINT_STAGE_ALONE);
  const [pickedTab, setTab] = useState<StageTab>('stage');
  const tab = pickedTab === 'stage' && !isStageAlone ? 'gear' : pickedTab;
  const [layers, setLayers] = useState<StageLayers>(EVERY_LAYER);
  const [load, setLoad] = useState<StageLoad>('loading');
  const [stageHost] = useState(createMovableHost);
  const copyText = useCopyText();
  const showOnStage = (key: string): void => {
    if (!isCardOnlyFullScreen) setTab('gear');
    selection.pick(key);
  };
  const closeCard = (): void => {
    if (!isFullScreen) setTab('gear');
    selection.closeCard();
  };
  const [bridge] = useState(() =>
    createStageBridge({
      onReady: () => setLoad('ready'),
      onFailure: () => setLoad('failed'),
    }),
  );
  const venueName = props.venueName ?? t('gear.stage.venue');
  const selectedItem = findSelectedItem(items, selectedKey);
  const selectedCable = findStageCable(selectedItem?.stageObject ?? null);
  const focus = selectStageFocus(items, selectedItem, holderKey);
  const rows = listStageRows(items, { holderKey, isInstalledHidden });
  const stageTab: SectionTab<StageTab> = {
    value: 'stage',
    label: t('gear.stage.stageTab'),
    icon: 'eye',
  };
  const tabs: readonly SectionTab<StageTab>[] = [
    ...(isStageAlone ? [stageTab] : []),
    { value: 'gear', label: t('gear.stage.gearTab'), icon: 'clipboard' },
    { value: 'channels', label: t('gear.stage.channelsTab'), icon: 'mic' },
  ];
  const filterByHolder = (pickedKey: string | null): void => {
    selection.forget();
    setPickedHolderKey(pickedKey);
    bridge.fly('audience');
  };
  const toggleLayer = (layer: StageLayer): void =>
    setLayers({ ...layers, [layer]: !layers[layer] });

  const listControls = (
    <>
      <HolderTileGroup
        tiles={holderTiles}
        venueName={venueName}
        pickedKey={holderKey}
        onPick={filterByHolder}
      />
      <div className="flex items-center justify-between gap-2">
        <Chip pressed={isInstalledHidden} onPress={() => setIsInstalledHidden(!isInstalledHidden)}>
          {t('gear.stage.hideInstalled')}
        </Chip>
        <IconButton
          icon="plus"
          variant="primary"
          label={t('gear.add')}
          onClick={() => onOpenSheet(null)}
        />
      </div>
    </>
  );
  const gearList =
    rows.length === 0 ? (
      <EmptyState icon="clipboard">{t('gear.stage.nothing')}</EmptyState>
    ) : (
      <ul className={GEAR_LIST_CLASS}>
        {rows.map((item) => (
          <StageGearRow
            key={item.id}
            item={item}
            members={members}
            venueName={venueName}
            onSelect={() => selection.pick(item.id)}
            onHoldingChange={(holding) => onChange({ id: item.id, ...holding, seen: 'as-shown' })}
            onInstalledChange={(isInstalled) =>
              onChange({ id: item.id, isInstalled, seen: 'as-shown' })
            }
          />
        ))}
      </ul>
    );
  const channelRows = listChannelRows(items);
  const consoleNote = findConsoleNote(items);
  const copyChannels = (): void =>
    copyText.copy(
      formatChannelSheet({
        heading: t('gear.stage.channelsHeading', { concert: props.back.label }),
        note: consoleNote,
        rows: channelRows,
      }),
    );
  const channelList =
    channelRows.length === 0 ? (
      <EmptyState icon="clipboard">{t('gear.stage.noChannels')}</EmptyState>
    ) : (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon="copy" onClick={copyChannels}>
            {t('gear.stage.copyChannels')}
          </Button>
          {copyText.feedback === null ? null : (
            <p
              role={copyText.feedback === 'copied' ? 'status' : 'alert'}
              className="m-0 text-meta text-ink-soft"
            >
              {copyText.feedback === 'copied'
                ? t('gear.stage.channelsCopied')
                : t('gear.stage.copyChannelsFailed')}
            </p>
          )}
        </div>
        <StageChannelList rows={channelRows} note={consoleNote} onSelect={showOnStage} />
      </>
    );
  const isCardOnPage = selectedItem !== null && !isCardOnlyFullScreen;
  const isStageShown = isCardOnPage || tab === (isStageAlone ? 'stage' : 'gear');
  const isColumnShown = tab !== 'stage';
  const layout = isStageAlone ? 'alone' : 'beside';
  const controls = (
    <>
      <SectionTabs label={t('gear.stage.tabsLabel')} tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'gear' ? listControls : null}
    </>
  );
  const card =
    selectedItem === null ? null : (
      <StageItemCard
        item={selectedItem}
        cableMetres={
          selectedCable === null ? null : measureCableMetres(stageCables[selectedCable.object])
        }
        connectedItems={listConnectedItems(items, selectedItem.stageObject)}
        members={members}
        venueName={venueName}
        isOverStage={isFullScreen}
        onSelect={selection.pick}
        onShowWholeList={closeCard}
        onHoldingChange={(holding) =>
          onChange({ id: selectedItem.id, ...holding, seen: 'as-shown' })
        }
        onInstalledChange={(isInstalled) =>
          onChange({ id: selectedItem.id, isInstalled, seen: 'as-shown' })
        }
        onEdit={() => onOpenSheet(selectedItem)}
      />
    );
  const stage = (
    <ConcertStage
      bridge={bridge}
      load={load}
      scenery={{ ...selectStageScenery(items, focus, layers), isBriefVisit: isPickVisit }}
      labels={listStageLabels(items, focus, layers.names)}
      layers={layers}
      back={props.back}
      isFullScreen={isFullScreen}
      onPick={selection.pick}
      onLayerToggle={toggleLayer}
      onFullScreenToggle={isFullScreen ? fullScreen.leave : fullScreen.enter}
    />
  );

  return (
    <div
      data-gear-stage={isStageShown ? '' : undefined}
      data-fills-screen={isStageShown && isStageAlone ? '' : undefined}
      data-fits-screen={isStageAlone && !isStageShown ? true : undefined}
      className={
        isStageShown ? BOARD_CLASS_BY_LAYOUT[layout] : 'flex min-h-0 max-w-[960px] flex-col'
      }
    >
      {createPortal(stage, stageHost.element)}
      <div
        ref={isFullScreen ? undefined : stageHost.settleIn}
        hidden={!isStageShown}
        className={STAGE_CLASS_BY_LAYOUT[layout]}
      />
      {isFullScreen ? (
        <SceneStage label={t('gear.stage.title')} onClose={fullScreen.leave}>
          <FailureNotice place="in-scene" />
          <div className="group/full-screen flex min-h-0 flex-1 flex-col landscape:flex-row">
            <div ref={stageHost.settleIn} className={FULL_SCREEN_STAGE_CLASS} />
            {card === null ? null : <div className={FULL_SCREEN_CARD_CLASS}>{card}</div>}
          </div>
          <div ref={props.settleSheetIn} />
        </SceneStage>
      ) : null}
      {isCardOnPage ? (
        <div className={CARD_COLUMN_CLASS}>{isFullScreen ? null : card}</div>
      ) : (
        <>
          {isStageAlone ? (
            <PinnedControls area={props.pinnedArea}>{controls}</PinnedControls>
          ) : null}
          {isColumnShown ? (
            <div className={COLUMN_CLASS}>
              {isStageAlone ? null : <div className={PINNED_COLUMN_TOP_CLASS}>{controls}</div>}
              {tab === 'gear' ? gearList : channelList}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
