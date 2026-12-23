// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { updatePlans, usePlannedBuilds } from './planned-builds.store';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function PlansProbe({ code }: { readonly code: string }) {
  return <output>{JSON.stringify(usePlannedBuilds(code))}</output>;
}

const stage: { root: Root | null } = { root: null };

function mount(code: string): void {
  act(() => {
    stage.root?.render(<PlansProbe code={code} />);
  });
}

function readPlans(): unknown {
  return JSON.parse(document.querySelector('output')?.textContent ?? 'null');
}

// @FollowsBlueprint test-hook-probe
describe('usePlannedBuilds', () => {
  beforeEach(() => {
    const container = document.createElement('div');
    document.body.append(container);
    stage.root = createRoot(container);
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    document.body.replaceChildren();
  });

  it('shows the plans of the game it reads and starts afresh in another game', () => {
    mount('AAAAA');
    act(() => updatePlans('AAAAA', (plans) => [...plans, { kind: 'road', edge: 3 }]));
    act(() => updatePlans('AAAAA', (plans) => [...plans, { kind: 'settlement', vertex: 5 }]));
    expect(readPlans()).toEqual([
      { kind: 'road', edge: 3 },
      { kind: 'settlement', vertex: 5 },
    ]);
    mount('BBBBB');
    expect(readPlans()).toEqual([]);
    act(() => updatePlans('BBBBB', (plans) => [...plans, { kind: 'city', vertex: 7 }]));
    expect(readPlans()).toEqual([{ kind: 'city', vertex: 7 }]);
  });
});
