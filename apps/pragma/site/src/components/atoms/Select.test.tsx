// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

const OPTIONS = [
  { value: 'venue', label: 'Le Petit Bain' },
  { value: 'marc', label: 'Maximilien-Alexandre' },
];

// @FollowsBlueprint test-component-render
describe('Select', () => {
  afterEach(cleanup);

  it('writes the chosen name on two lines at most, and keeps every option whole in its open list', () => {
    render(<Select label="Holder" value="marc" options={OPTIONS} onSelect={vi.fn()} />);
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Holder' });
    expect(select.tagName).toBe('SELECT');
    expect(select.value).toBe('marc');
    const chosen = document.querySelector('[data-chosen-option]');
    expect(chosen?.textContent).toBe('Maximilien-Alexandre');
    expect(chosen?.classList.contains('break-words')).toBe(true);
    expect(chosen?.classList.contains('line-clamp-2')).toBe(true);
    expect([...select.options].map((option) => option.textContent)).toEqual([
      'Le Petit Bain',
      'Maximilien-Alexandre',
    ]);
    expect(select.classList.contains('opacity-0')).toBe(true);
  });

  it('hands back the value of the option picked', () => {
    const onSelect = vi.fn();
    render(<Select label="Holder" value="marc" options={OPTIONS} onSelect={onSelect} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'venue' } });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('venue');
  });

  it('writes nothing for a value no option carries', () => {
    render(<Select label="Holder" value="gone" options={OPTIONS} onSelect={vi.fn()} />);
    expect(document.querySelector('[data-chosen-option]')?.textContent).toBe('');
  });
});
