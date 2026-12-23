// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplayControls } from './ReplayControls';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

const translate = i18next.getFixedT(null, 'replay');

// @FollowsBlueprint test-component-render
describe('ReplayControls', () => {
  it('draws the play button as the raised green disc of artboard P-replay, 60 px wide', () => {
    const onPlay = vi.fn();
    act(() => {
      stage.root?.render(
        <ReplayControls
          applied={0}
          recordCount={4}
          marks={[]}
          isPlaying={false}
          speed={1}
          onSeek={vi.fn()}
          onPlay={onPlay}
          onPause={vi.fn()}
          onCycleSpeed={vi.fn()}
        />,
      );
    });
    const play = document.querySelector<HTMLButtonElement>(
      `button[aria-label="${translate('play')}"]`,
    );
    expect(play?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(play?.className.split(' ')).toEqual(expect.arrayContaining(['size-15', 'rounded-full']));
    act(() => {
      play?.click();
    });
    expect(onPlay).toHaveBeenCalledOnce();
  });
});
