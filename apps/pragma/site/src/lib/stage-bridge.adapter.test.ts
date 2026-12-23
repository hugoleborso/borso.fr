// @vitest-environment jsdom
import { STAGE_OBJECTS } from '@domain/stage-plot.core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStageBridge } from './stage-bridge.adapter';
import type { StageScenery } from './stage-interaction.core';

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
};

function openFakeStage(load?: () => Promise<never>) {
  const control = { show: vi.fn(), fly: vi.fn(), close: vi.fn() };
  const openStageScene = vi.fn(() => control);
  const events = { onPick: vi.fn(), onReady: vi.fn(), onFailure: vi.fn() };
  const bridge = createStageBridge(events, load ?? (() => Promise.resolve({ openStageScene })));
  return { bridge, control, events, openStageScene, host: document.createElement('div') };
}

describe('createStageBridge', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens the scene on its host, with the scenery asked for meanwhile', async () => {
    const { bridge, control, events, host, openStageScene } = openFakeStage();
    bridge.attach(host);
    bridge.show(SCENERY);
    bridge.fly('top');
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    expect(openStageScene).toHaveBeenCalledWith(host, events.onPick);
    expect(control.show).toHaveBeenCalledExactlyOnceWith(SCENERY);
    expect(control.fly).not.toHaveBeenCalled();
  });

  it('passes on what comes once the scene is open', async () => {
    const { bridge, control, events, host } = openFakeStage();
    bridge.attach(host);
    await vi.waitFor(() => expect(events.onReady).toHaveBeenCalledOnce());
    expect(control.show).not.toHaveBeenCalled();
    bridge.show(SCENERY);
    bridge.fly('top');
    expect(control.show).toHaveBeenCalledExactlyOnceWith(SCENERY);
    expect(control.fly).toHaveBeenCalledExactlyOnceWith('top');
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
    const bridge = createStageBridge({ onPick: vi.fn(), onReady, onFailure: vi.fn() });
    const host = document.createElement('div');
    bridge.attach(host);
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    expect(drawnScene.open.mock.calls[0]?.[0]).toBe(host);
  });
});
