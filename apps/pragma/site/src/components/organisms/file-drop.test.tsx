// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileDrop } from './FileDrop';
import '../../i18n/i18n.setup';
import { jsonResponse, stubFetch } from '../../lib/queries/queries.test-utils';

function withQueryClient(children: ReactNode): ReactNode {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const REMOVE_BUTTON_TEXT_EN = 'Remove';

function findRemoveButton(container: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(container.querySelectorAll('button'));
  return buttons.find((button) => button.textContent.trim() === REMOVE_BUTTON_TEXT_EN) ?? null;
}

// @FollowsBlueprint test-component-render
describe('FileDrop — Remove button', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('renders Remove in the uploaded state and falls back to the empty drop-zone when clicked', async () => {
    const onUploaded = vi.fn();
    const onRemoved = vi.fn();

    act(() => {
      root.render(
        withQueryClient(
          <FileDrop
            currentObjectKey="charts/abc.pdf"
            onUploaded={onUploaded}
            onRemoved={onRemoved}
          />,
        ),
      );
    });

    const removeButton = findRemoveButton(container);
    expect(removeButton).not.toBeNull();
    expect(container.textContent).toContain('charts/abc.pdf');

    await act(async () => {
      removeButton?.click();
    });

    expect(onRemoved).toHaveBeenCalledTimes(1);
    expect(onUploaded).not.toHaveBeenCalled();

    act(() => {
      root.render(
        withQueryClient(
          <FileDrop currentObjectKey="" onUploaded={onUploaded} onRemoved={onRemoved} />,
        ),
      );
    });

    expect(findRemoveButton(container)).toBeNull();
    expect(container.textContent).not.toContain('charts/abc.pdf');
  });

  it('omits the Remove button when no onRemoved handler is provided', () => {
    act(() => {
      root.render(
        withQueryClient(<FileDrop currentObjectKey="charts/abc.pdf" onUploaded={vi.fn()} />),
      );
    });
    expect(findRemoveButton(container)).toBeNull();
  });

  it('says in a sentence that the upload failed when the server refuses to sign it', async () => {
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    act(() => root.render(withQueryClient(<FileDrop onUploaded={vi.fn()} />)));
    const input = container.querySelector('input[type=file]');
    if (input === null) throw new Error('no file field');
    const photo = new File(['photo'], 'chart.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [photo] });
    act(() => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await vi.waitFor(() =>
      expect(container.querySelector('[role=alert]')?.textContent).toBe(
        'Upload failed. Please try again.',
      ),
    );
    stub.restore();
  });
});
