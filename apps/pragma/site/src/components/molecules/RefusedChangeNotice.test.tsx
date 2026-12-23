// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { RefusedChangeNotice } from './RefusedChangeNotice';

const REFUSAL = { key: 'key-1', root: 'tasks', title: 'Strings', canSendAgain: false } as const;

// @FollowsBlueprint test-component-render
describe('the notice of a refused change', () => {
  afterEach(cleanup);

  it('says what was refused, and closes', () => {
    const onDismiss = vi.fn();
    render(
      <RefusedChangeNotice change={REFUSAL} onDismiss={onDismiss} onSendAgain={() => undefined} />,
    );
    expect(screen.getByRole('alert').textContent).toContain('The server refused a change.');
    expect(screen.getByRole('alert').textContent).toContain('Strings');
    expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('offers to send again a change the server failed on', () => {
    const onSendAgain = vi.fn();
    render(
      <RefusedChangeNotice
        change={{ ...REFUSAL, title: null, canSendAgain: true }}
        onDismiss={() => undefined}
        onSendAgain={onSendAgain}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(onSendAgain).toHaveBeenCalledOnce();
  });
});
