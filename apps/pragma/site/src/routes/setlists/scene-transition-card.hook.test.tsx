// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SceneTransitionCardView, useSceneTransitionCard } from './scene-transition-card.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function renderHook(): {
  readonly read: () => SceneTransitionCardView;
  readonly unmount: () => void;
} {
  let latest: SceneTransitionCardView | null = null;
  function Probe(): null {
    latest = useSceneTransitionCard();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<Probe />));
  return {
    read: () => {
      if (latest === null) throw new TypeError('the hook never rendered');
      return latest;
    },
    unmount: () => act(() => root.unmount()),
  };
}

type ReportEntries = (entries: readonly { readonly isIntersecting: boolean }[]) => void;

function stubIntersectionObserver() {
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  const reports: ReportEntries[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly observe = observer.observe;
      readonly disconnect = observer.disconnect;
      constructor(report: ReportEntries) {
        reports.push(report);
      }
    },
  );
  const report = (...areIntersecting: boolean[]): void => {
    act(() => reports.at(-1)?.(areIntersecting.map((isIntersecting) => ({ isIntersecting }))));
  };
  return { observer, report };
}

// @FollowsBlueprint test-component-render
describe('useSceneTransitionCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says the card is in view while any part of it is, and not once it is detached', () => {
    const { observer, report } = stubIntersectionObserver();
    const hook = renderHook();
    const card = document.createElement('section');
    const detachCard = hook.read().attachCard(card);
    expect(observer.observe).toHaveBeenCalledExactlyOnceWith(card);

    report(true, false);
    expect(hook.read().isCardInView).toBe(true);
    report(false);
    expect(hook.read().isCardInView).toBe(false);

    report(true);
    act(() => detachCard?.());
    expect(observer.disconnect).toHaveBeenCalledOnce();
    expect(hook.read().isCardInView).toBe(false);
    hook.unmount();
  });

  it('observes nothing when no card is drawn', () => {
    const { observer } = stubIntersectionObserver();
    const hook = renderHook();
    expect(hook.read().attachCard(null)).toBeUndefined();
    expect(observer.observe).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('keeps the strip showing in a browser without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    Reflect.deleteProperty(window, 'IntersectionObserver');
    const hook = renderHook();
    expect(hook.read().attachCard(document.createElement('section'))).toBeUndefined();
    expect(hook.read().isCardInView).toBe(false);
    hook.unmount();
    vi.unstubAllGlobals();
  });
});
