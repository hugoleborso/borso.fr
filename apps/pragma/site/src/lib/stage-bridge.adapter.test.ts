// @vitest-environment jsdom
import { STAGE_OBJECTS } from '@domain/stage-plot.core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStageBridge } from './stage-bridge.adapter';
import type { StageScenery } from './stage-interaction.core';
import type { openStageScene as openStageSceneType } from './stage-scene.adapter';

const drawnScene = vi.hoisted(() => ({
  open: vi.fn<(host: unknown) => object>(() => ({ show: vi.fn(), fly: vi.fn(), close: vi.fn() })),
}));

vi.mock('./stage-scene.adapter', () => ({ openStageScene: drawnScene.open }));

const SCENERY: StageScenery = {
  selected: 'console',
  litObjects: null,
  listedObjects: STAGE_OBJECTS,
  areCablesShown: true,
  areMusiciansShown: true,
  isBriefVisit: false,
};

function openFakeStage(load?: () => Promise<never>) {
  const control = { show: vi.fn(), fly: vi.fn(), close: vi.fn() };
  const openStageScene = vi.fn<typeof openStageSceneType>(() => control);
  const events = { onReady: vi.fn(), onFailure: vi.fn() };
  const bridge = createStageBridge(events, load ?? (() => Promise.resolve({ openStageScene })));
  return { bridge, control, events, openStageScene, host: document.createElement('div') };
}

describe('createStageBridge', () => {
  const onPick = vi.fn();

  afterEach(() => {
    vi.restoreAllMocks();
    onPick.mockClear();
  });

  it('opens the scene on its host, with the scenery asked for meanwhile', async () => {
    const { bridge, control, events, host, openStageScene } = openFakeStage();
    bridge.attach(host);
    bridge.show(SCENERY, onPick);
    bridge.fly('top');
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    expect(openStageScene).toHaveBeenCalledWith(host, expect.any(Function));
    expect(control.show).toHaveBeenCalledExactlyOnceWith(SCENERY);
    expect(control.fly).not.toHaveBeenCalled();
  });

  it('passes on what comes once the scene is open', async () => {
    const { bridge, control, events, host } = openFakeStage();
    bridge.attach(host);
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    expect(control.show).not.toHaveBeenCalled();
    bridge.show(SCENERY, onPick);
    bridge.fly('top');
    expect(control.show).toHaveBeenCalledExactlyOnceWith(SCENERY);
    expect(control.fly).toHaveBeenCalledExactlyOnceWith('top');
  });

  it('tells a pick to the last one who showed the scenery', async () => {
    const { bridge, events, host, openStageScene } = openFakeStage();
    bridge.attach(host);
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    const pickOnStage = openStageScene.mock.lastCall?.[1];
    pickOnStage?.('console');
    const onEarlierPick = vi.fn();
    bridge.show(SCENERY, onEarlierPick);
    bridge.show(SCENERY, onPick);
    pickOnStage?.('console');
    expect(onPick).toHaveBeenCalledExactlyOnceWith('console');
    expect(onEarlierPick).not.toHaveBeenCalled();
  });

  it('closes the scene when the host leaves', async () => {
    const { bridge, control, events, host } = openFakeStage();
    const detach = bridge.attach(host);
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    detach?.();
    bridge.fly('top');
    expect(control.close).toHaveBeenCalledOnce();
    expect(control.fly).not.toHaveBeenCalled();
  });

  it('opens nothing for a host that left before the scene loaded', async () => {
    const { bridge, events, host, openStageScene } = openFakeStage();
    bridge.attach(host)?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(openStageScene).not.toHaveBeenCalled();
    expect(events.onReady).not.toHaveBeenCalled();
  });

  it('does nothing without a host', () => {
    const { bridge, openStageScene } = openFakeStage();
    expect(bridge.attach(null)).toBeUndefined();
    expect(openStageScene).not.toHaveBeenCalled();
  });

  it('reports a device that cannot draw the scene', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failure = new Error('no WebGL');
    const { bridge, events, host } = openFakeStage(() => Promise.reject(failure));
    bridge.attach(host);
    await vi.waitFor(() => expect(events.onFailure).toHaveBeenCalledOnce());
    expect(logged).toHaveBeenCalledWith(failure);
  });

  it('keeps a failure quiet once the host left', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { bridge, events, host } = openFakeStage(() => Promise.reject(new Error('no WebGL')));
    bridge.attach(host)?.();
    await vi.waitFor(() => expect(logged).toHaveBeenCalledOnce());
    expect(events.onFailure).not.toHaveBeenCalled();
  });

  it('loads the drawn scene by default', async () => {
    const onReady = vi.fn();
    const bridge = createStageBridge({ onReady, onFailure: vi.fn() });
    const host = document.createElement('div');
    bridge.attach(host);
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    expect(drawnScene.open.mock.calls[0]?.[0]).toBe(host);
  });
});
