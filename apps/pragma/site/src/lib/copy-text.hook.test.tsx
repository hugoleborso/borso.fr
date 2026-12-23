// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCopyText } from './copy-text.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function CopyProbe({ text = '1. Take Five' }: { readonly text?: string | null }): JSX.Element {
  const copyText = useCopyText();
  return (
    <>
      <button type="button" onClick={() => copyText.copy(text)}>
        copy
      </button>
      <span data-testid="feedback">{copyText.feedback ?? 'none'}</span>
    </>
  );
}

function readFeedback(): string {
  return screen.getByTestId('feedback').textContent;
}

async function copyAndSettle(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'copy' }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function advanceBy(durationMs: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(durationMs);
  });
}

// @FollowsBlueprint test-hook-probe
describe('useCopyText', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('says the text was copied, then stops saying it two seconds later', async () => {
    render(<CopyProbe />);
    expect(readFeedback()).toBe('none');
    await copyAndSettle();
    expect(writeText).toHaveBeenCalledExactlyOnceWith('1. Take Five');
    expect(readFeedback()).toBe('copied');
    await advanceBy(1999);
    expect(readFeedback()).toBe('copied');
    await advanceBy(1);
    expect(readFeedback()).toBe('none');
  });

  it('says the copy failed when the browser refuses it', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    render(<CopyProbe />);
    await copyAndSettle();
    expect(readFeedback()).toBe('failed');
  });

  it('says the copy failed when there was no text to copy', async () => {
    render(<CopyProbe text={null} />);
    await copyAndSettle();
    expect(writeText).not.toHaveBeenCalled();
    expect(readFeedback()).toBe('failed');
  });

  it('keeps the second copy message for its full two seconds when the first timer ends', async () => {
    render(<CopyProbe />);
    await copyAndSettle();
    await advanceBy(1500);
    await copyAndSettle();
    await advanceBy(1000);
    expect(readFeedback()).toBe('copied');
    await advanceBy(1000);
    expect(readFeedback()).toBe('none');
  });
});
