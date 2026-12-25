// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReplayPlayback } from './replay-playback.hook';

function PlaybackProbe({ recordCount }: { readonly recordCount: number }) {
  const playback = useReplayPlayback(recordCount);
  return (
    <div>
      <p data-testid="playback">{`${playback.applied}/${String(playback.isPlaying)}/${playback.speed}`}</p>
      <button type="button" onClick={playback.play}>
        play
      </button>
      <button type="button" onClick={playback.pause}>
        pause
      </button>
      <button type="button" onClick={() => playback.seek(1)}>
        seek
      </button>
      <button type="button" onClick={playback.cycleSpeed}>
        speed
      </button>
    </div>
  );
}

function readPlayback(): string | null {
  return screen.getByTestId('playback').textContent;
}

// @FollowsBlueprint test-hook-probe
describe('useReplayPlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('opens on the first record, paused at normal speed', () => {
    render(<PlaybackProbe recordCount={3} />);
    expect(readPlayback()).toBe('1/false/1');
  });

  it('opens on the start when the game holds no record', () => {
    render(<PlaybackProbe recordCount={0} />);
    expect(readPlayback()).toBe('0/false/1');
  });

  it('plays from a seek one record per beat, faster after a speed change, and pauses', () => {
    render(<PlaybackProbe recordCount={3} />);
    fireEvent.click(screen.getByText('seek'));
    fireEvent.click(screen.getByText('speed'));
    fireEvent.click(screen.getByText('play'));
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(readPlayback()).toBe('2/true/2');
    fireEvent.click(screen.getByText('pause'));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(readPlayback()).toBe('2/false/2');
  });
});
