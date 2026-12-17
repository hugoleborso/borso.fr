import { describe, expect, it } from 'vitest';
import {
  areAllOpaque,
  findStageObjectAround,
  isHovering,
  isLayerShown,
  isNodeShown,
  isObjectDrawn,
  isOverhead,
  isTap,
  isOverheadShown,
  listHaloedObjects,
  pairStageObjects,
  type StageScenery,
  selectAspect,
  selectCableLook,
  selectFlightProgress,
  selectObjectToVisit,
  selectStepSeconds,
  selectWalkKey,
  toSceneCoordinates,
} from './stage-interaction.core';

const SCENERY: StageScenery = {
  selected: null,
  litObjects: null,
  listedObjects: [],
  areCablesShown: true,
  areMusiciansShown: true,
};

describe('selectWalkKey', () => {
  const press = { key: 'ArrowUp', isShortcut: false, isKeyboardTaken: false };

  it.each(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])('walks with %s', (key) => {
    expect(selectWalkKey({ ...press, key })).toBe(key);
  });

  it('leaves the other keys, the shortcuts and the fields alone', () => {
    expect(selectWalkKey({ ...press, key: 'Enter' })).toBeNull();
    expect(selectWalkKey({ ...press, isShortcut: true })).toBeNull();
    expect(selectWalkKey({ ...press, isKeyboardTaken: true })).toBeNull();
  });
});

describe('selectFlightProgress', () => {
  it('grows with time and stops on arrival', () => {
    expect(selectFlightProgress(100, 100, false)).toBe(0);
    expect(selectFlightProgress(100, 425, false)).toBe(0.5);
    expect(selectFlightProgress(100, 5000, false)).toBe(1);
  });

  it('arrives at once for who asked for less motion', () => {
    expect(selectFlightProgress(100, 100, true)).toBe(1);
  });
});

describe('selectStepSeconds', () => {
  it('measures the time since the last step, within reason', () => {
    expect(selectStepSeconds(null, 5000)).toBe(0.016);
    expect(selectStepSeconds(1000, 1030)).toBe(0.03);
    expect(selectStepSeconds(1000, 9000)).toBe(0.05);
  });
});

describe('isTap', () => {
  it('tells a tap from a drag', () => {
    expect(isTap({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(true);
    expect(isTap({ x: 10, y: 10 }, { x: 16, y: 10 })).toBe(false);
    expect(isTap({ x: 10, y: 10 }, { x: 10, y: 16 })).toBe(false);
    expect(isTap(null, { x: 10, y: 10 })).toBe(false);
  });
});

describe('isHovering', () => {
  it('follows a mouse with no button down', () => {
    expect(isHovering({ pointerType: 'mouse', buttons: 0 })).toBe(true);
    expect(isHovering({ pointerType: 'mouse', buttons: 1 })).toBe(false);
    expect(isHovering({ pointerType: 'touch', buttons: 0 })).toBe(false);
  });
});

describe('toSceneCoordinates', () => {
  const bounds = { left: 100, top: 50, width: 200, height: 80 };

  it('runs from -1 to 1, upwards', () => {
    expect(toSceneCoordinates({ x: 100, y: 50 }, bounds)).toEqual({ x: -1, y: 1 });
    expect(toSceneCoordinates({ x: 300, y: 130 }, bounds)).toEqual({ x: 1, y: -1 });
    expect(toSceneCoordinates({ x: 200, y: 90 }, bounds)).toEqual({ x: 0, y: 0 });
  });
});

describe('selectAspect', () => {
  it('survives a frame with no height yet', () => {
    expect(selectAspect(300, 200)).toBe(1.5);
    expect(selectAspect(300, 0)).toBe(300);
  });
});

describe('selectObjectToVisit', () => {
  it('visits a new selection only', () => {
    expect(selectObjectToVisit('console', null)).toBe('console');
    expect(selectObjectToVisit('console', 'console')).toBeNull();
    expect(selectObjectToVisit(null, 'console')).toBeNull();
  });
});

describe('selectCableLook', () => {
  it('dims the cables left out', () => {
    expect(selectCableLook('cable-1', null)).toEqual({ opacity: 1, emissiveIntensity: 0.25 });
    expect(selectCableLook('cable-1', ['cable-1'])).toEqual({ opacity: 1, emissiveIntensity: 0.8 });
    expect(selectCableLook('cable-1', [])).toEqual({ opacity: 0.12, emissiveIntensity: 0.25 });
  });
});

describe('isLayerShown', () => {
  it('hides each layer on its own', () => {
    const hidden = { ...SCENERY, areCablesShown: false, areMusiciansShown: false };
    expect(
      ['musicians', 'cables', 'wireless-links', 'console'].map((name) =>
        isLayerShown(name, hidden),
      ),
    ).toEqual([false, false, false, true]);
    expect(isLayerShown('musicians', { ...hidden, areMusiciansShown: true })).toBe(true);
    expect(isLayerShown('cables', { ...hidden, areCablesShown: true })).toBe(true);
    expect(isLayerShown('wireless-links', { ...hidden, areCablesShown: true })).toBe(true);
  });
});

describe('isOverhead', () => {
  it('names what hangs above the stage', () => {
    expect(['beam', 'stage-lights', 'console'].map(isOverhead)).toEqual([true, true, false]);
  });

  it('hides it from an eye as high as it is', () => {
    expect(isOverheadShown(2.6, false)).toBe(true);
    expect(isOverheadShown(2.65, false)).toBe(false);
    expect(isOverheadShown(9, true)).toBe(true);
  });
});

describe('findStageObjectAround', () => {
  const consoleNode = { name: 'console', parent: { name: 'scene', parent: null } };

  it('climbs to the stage object', () => {
    expect(findStageObjectAround({ name: '', parent: consoleNode })).toBe('console');
  });

  it('finds none in the scenery', () => {
    expect(findStageObjectAround({ name: 'wall', parent: null })).toBeNull();
  });
});

describe('isNodeShown', () => {
  it('needs its whole line of parents shown', () => {
    const shown = { visible: true, parent: null };
    expect(isNodeShown(shown)).toBe(true);
    expect(isNodeShown({ visible: false, parent: shown })).toBe(false);
    expect(isNodeShown({ visible: true, parent: shown })).toBe(true);
    expect(isNodeShown({ visible: true, parent: { visible: false, parent: null } })).toBe(false);
  });
});

describe('listHaloedObjects', () => {
  it('marks the selected object alone, unless it is a cable', () => {
    expect(listHaloedObjects({ selected: 'console', litObjects: ['cable-3', 'keyboard'] })).toEqual(
      ['console'],
    );
    expect(listHaloedObjects({ selected: 'cable-3', litObjects: ['cable-3'] })).toEqual([]);
  });

  it('marks every object a holder brings, without its cables', () => {
    const litObjects = ['cable-3', 'keyboard', 'console'] as const;
    expect(listHaloedObjects({ selected: null, litObjects })).toEqual(['keyboard', 'console']);
    expect(listHaloedObjects({ selected: null, litObjects: null })).toEqual([]);
  });
});

describe('areAllOpaque', () => {
  it('needs every side of a thing to be opaque', () => {
    expect(areAllOpaque([{ transparent: false }, { transparent: false }])).toBe(true);
    expect(areAllOpaque([{ transparent: false }, { transparent: true }])).toBe(false);
  });
});

describe('isObjectDrawn', () => {
  it('draws a band object only while a gear item stands for it', () => {
    expect(isObjectDrawn('guitar-music-stand', SCENERY)).toBe(false);
    expect(isObjectDrawn('guitar-music-stand', { listedObjects: ['guitar-music-stand'] })).toBe(
      true,
    );
  });

  it('always draws what belongs to the venue', () => {
    expect(isObjectDrawn('left-wall-socket', SCENERY)).toBe(true);
  });
});

describe('pairStageObjects', () => {
  it('keeps the nodes named after a stage object, under that name', () => {
    const console = { name: 'console' };
    expect(pairStageObjects([{ name: 'beam' }, console])).toEqual([['console', console]]);
  });
});
