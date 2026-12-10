import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Galaxy } from './Galaxy';

interface CreatedCanvases {
  created: HTMLCanvasElement[];
}

const rendererCanvases = vi.hoisted((): CreatedCanvases => ({ created: [] }));
const contextState = vi.hoisted(() => ({ isLost: false }));

const inertOgl = vi.hoisted(() => {
  class InertPart {
    readonly isInert = true;
  }
  return { InertPart };
});

vi.mock('ogl', () => {
  class FakeRenderer {
    gl: {
      canvas: HTMLCanvasElement;
      enable: () => void;
      blendFunc: () => void;
      clearColor: () => void;
      isContextLost: () => boolean;
      getExtension: () => null;
    };
    constructor() {
      const canvas = document.createElement('canvas');
      rendererCanvases.created.push(canvas);
      this.gl = {
        canvas,
        enable: () => undefined,
        blendFunc: () => undefined,
        clearColor: () => undefined,
        isContextLost: () => contextState.isLost,
        getExtension: () => null,
      };
    }
    setSize() {
      return undefined;
    }
    render() {
      return undefined;
    }
  }
  return {
    Renderer: FakeRenderer,
    Color: inertOgl.InertPart,
    Program: inertOgl.InertPart,
    Mesh: inertOgl.InertPart,
    Triangle: inertOgl.InertPart,
  };
});

function setVisibility(visibilityState: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibilityState,
  });
}

function latestCanvas(): HTMLCanvasElement {
  const canvas = rendererCanvases.created.at(-1);
  if (canvas === undefined) throw new Error('the Galaxy created no renderer');
  return canvas;
}

function loseContext(): void {
  contextState.isLost = true;
  act(() => {
    latestCanvas().dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  });
}

beforeEach(() => {
  rendererCanvases.created = [];
  contextState.isLost = false;
  setVisibility('visible');
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('Galaxy', () => {
  it('rebuilds its renderer on a fresh canvas when the browser restores a lost context', () => {
    render(<Galaxy />);
    loseContext();
    contextState.isLost = false;
    act(() => {
      latestCanvas().dispatchEvent(new Event('webglcontextrestored'));
    });
    expect(rendererCanvases.created).toHaveLength(2);
  });

  it('rebuilds its renderer when the page shows again with the context still lost', () => {
    render(<Galaxy />);
    setVisibility('hidden');
    loseContext();
    setVisibility('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rendererCanvases.created).toHaveLength(2);
  });

  it('keeps its renderer when the page shows again with the context alive', () => {
    render(<Galaxy />);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rendererCanvases.created).toHaveLength(1);
  });

  it('asks the browser to restore a lost context', () => {
    render(<Galaxy />);
    const lostEvent = new Event('webglcontextlost', { cancelable: true });
    act(() => {
      latestCanvas().dispatchEvent(lostEvent);
    });
    expect(lostEvent.defaultPrevented).toBe(true);
  });
});
