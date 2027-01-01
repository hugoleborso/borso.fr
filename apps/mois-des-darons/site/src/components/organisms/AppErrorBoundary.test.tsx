import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { AppErrorBoundary } from './AppErrorBoundary';

const reportRenderFailure = vi.hoisted(() => vi.fn());
vi.mock('@borso/shared/observability/browser-reporting', () => ({ reportRenderFailure }));

function FallingScreen(): never {
  throw new Error('render broke');
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-component-render
describe('AppErrorBoundary', () => {
  it('replaces a screen that failed by a way out, and reports it', () => {
    vi.spyOn(console, 'error').mockReturnValue();
    render(
      <AppErrorBoundary>
        <FallingScreen />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeTruthy();
    expect(reportRenderFailure).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: 'render broke' }),
      expect.stringContaining('FallingScreen'),
    );
  });
});
