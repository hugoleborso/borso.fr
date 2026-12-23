// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beginJump, endJump } from '../../warp/warp-jump.store';
import { Galaxy } from './Galaxy';

interface CreatedCanvases {
  created: HTMLCanvasElement[];
}

const FRAME_MILLISECONDS = 16;
const JUMP_UNDER_WAY_MILLISECONDS = 800;

const rendererCanvases = vi.hoisted((): CreatedCanvases => ({ created: [] }));
const contextState = vi.hoisted(() => ({ isLost: false }));

interface ShaderUniform {
  value: unknown;
}

const shaderState = vi.hoisted(
  (): {
    uniforms: Record<string, ShaderUniform> | null;
    nextFrame: ((timestamp: number) => void) | null;
  } => ({ uniforms: null, nextFrame: null }),
);

const inertOgl = vi.hoisted(() => {
  class InertPart {
    readonly isInert = true;
  }
  class RecordingProgram {
    readonly uniforms: Record<string, ShaderUniform>;

    constructor(_context: unknown, options: { uniforms: Record<string, ShaderUniform> }) {
      this.uniforms = options.uniforms;
      shaderState.uniforms = options.uniforms;
    }
  }
  return { InertPart, RecordingProgram };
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
    Program: inertOgl.RecordingProgram,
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

function readUniform(name: string): number {
  const value = shaderState.uniforms?.[name]?.value;
  if (typeof value !== 'number') throw new TypeError(`the Galaxy holds no number uniform ${name}`);
  return value;
}

function drawFrame(timestamp: number): void {
  shaderState.nextFrame?.(timestamp);
}

function drawFramesAround(timestamp: number): { glow: number; distancePerFrame: number } {
  drawFrame(timestamp);
  const distanceBefore = readUniform('uStarSpeed');
  drawFrame(timestamp + FRAME_MILLISECONDS);
  return {
    glow: readUniform('uGlowIntensity'),
    distancePerFrame: readUniform('uStarSpeed') - distanceBefore,
  };
}

beforeEach(() => {
  rendererCanvases.created = [];
  contextState.isLost = false;
  setVisibility('visible');
  shaderState.uniforms = null;
  shaderState.nextFrame = null;
  vi.stubGlobal('requestAnimationFrame', (frame: (timestamp: number) => void) => {
    shaderState.nextFrame = frame;
    return 0;
  });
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

  it('runs its stars faster and glows brighter while the page jumps', () => {
    render(<Galaxy glowIntensity={0.3} starSpeed={0.5} />);
    const cruising = drawFramesAround(1_000);

    beginJump(2_000);
    const jumping = drawFramesAround(2_000 + JUMP_UNDER_WAY_MILLISECONDS);
    endJump();

    expect(jumping.glow).toBeGreaterThan(cruising.glow);
    expect(jumping.distancePerFrame).toBeGreaterThan(cruising.distancePerFrame);
  });
});
