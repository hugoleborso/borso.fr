// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type JSX, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WrappingEmailField } from './WrappingEmailField';

const ADDRESS = 'programmation.des.concerts@la-cave-a-musique-du-faubourg.example.com';

function EmailForm({ onSubmit }: { readonly onSubmit: () => void }): JSX.Element {
  const [address, setAddress] = useState(ADDRESS);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <WrappingEmailField
        id="bar-email"
        label="Email"
        value={address}
        onChange={setAddress}
        onBlur={() => undefined}
      />
    </form>
  );
}

function readField(): HTMLTextAreaElement {
  const field = screen.getByLabelText('Email');
  if (!(field instanceof HTMLTextAreaElement)) throw new TypeError('the address cannot wrap');
  return field;
}

// @FollowsBlueprint test-component-render
describe('WrappingEmailField', () => {
  afterEach(cleanup);

  it('starts on one line and wraps a long address instead of hiding its end', () => {
    render(<EmailForm onSubmit={vi.fn()} />);
    expect(readField().value).toBe(ADDRESS);
    expect(readField().rows).toBe(1);
    expect(readField().inputMode).toBe('email');
    expect(readField().maxLength).toBe(254);
  });

  it('holds an address, never a line break', () => {
    render(<EmailForm onSubmit={vi.fn()} />);
    fireEvent.change(readField(), { target: { value: ' booking@\nvenue.fr ' } });
    expect(readField().value).toBe('booking@venue.fr');
    expect(readField().validity.valid).toBe(true);
  });

  it('refuses what is not an address, as an e-mail field does', () => {
    render(<EmailForm onSubmit={vi.fn()} />);
    fireEvent.change(readField(), { target: { value: 'booking' } });
    expect(readField().validity.customError).toBe(true);
    fireEvent.change(readField(), { target: { value: 'booking@venue.fr' } });
    expect(readField().validity.valid).toBe(true);
  });

  it('saves on Enter, and on no other key', () => {
    const onSubmit = vi.fn();
    render(<EmailForm onSubmit={onSubmit} />);
    expect(fireEvent.keyDown(readField(), { key: 'a' })).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(readField(), { key: 'Enter' })).toBe(false);
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
