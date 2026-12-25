// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n';
import { DatePickerField } from './DatePickerField';
import { TimeOfDayField } from './TimeOfDayField';

const EDITION_START = '2027-05-01T18:30';
const BIDIRECTIONAL_ISOLATES = /[\u2066-\u2069]/g;

function readFieldText(): string {
  return screen.getByRole('group').textContent.replaceAll(BIDIRECTIONAL_ISOLATES, '');
}

async function useLanguage(language: string): Promise<void> {
  await act(async () => {
    await i18next.changeLanguage(language);
  });
}

// @FollowsBlueprint test-component-render
describe('DatePickerField', () => {
  afterEach(async () => {
    cleanup();
    await useLanguage('fr');
  });

  it('shows the moment day first on a 24 h clock in French', async () => {
    await useLanguage('fr');
    render(
      <DatePickerField
        id="start"
        label="Départ"
        kind="date-time"
        value={EDITION_START}
        onValueChange={vi.fn()}
      />,
    );
    expect(readFieldText()).toBe('01/05/2027 18:30');
  });

  it('reads English day first on a 24 h clock', async () => {
    await useLanguage('en');
    render(
      <DatePickerField
        id="start"
        label="Start"
        kind="date-time"
        value={EDITION_START}
        onValueChange={vi.fn()}
      />,
    );
    expect(readFieldText()).toBe('01/05/2027, 18:30');
  });

  it('hands back the same YYYY-MM-DDTHH:mm string when a segment is typed', async () => {
    const onValueChange = vi.fn();
    render(
      <DatePickerField
        id="start"
        label="Départ"
        kind="date-time"
        value={EDITION_START}
        onValueChange={onValueChange}
      />,
    );
    const hour = screen.getByRole('spinbutton', { name: /^heure/i });
    await userEvent.click(hour);
    await userEvent.keyboard('{ArrowUp}');
    expect(onValueChange).toHaveBeenLastCalledWith('2027-05-01T19:30');
  });

  it('opens a calendar whose French weeks start on Monday and picks a day as YYYY-MM-DD', async () => {
    const onValueChange = vi.fn();
    render(
      <DatePickerField
        id="birth"
        label="Naissance"
        kind="date"
        value="1990-03-07"
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /calendrier/i }));
    const days = screen.getAllByRole('button', { name: /1990$/ });
    expect(days[0]?.getAttribute('aria-label')).toMatch(/^lundi/);
    await userEvent.click(screen.getByRole('button', { name: /12 mars 1990/i }));
    expect(onValueChange).toHaveBeenLastCalledWith('1990-03-12');
  });
});

describe('TimeOfDayField', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows and hands back HH:mm on a 24 h clock', async () => {
    const onValueChange = vi.fn();
    render(<TimeOfDayField label="Boucle 3" value="23:09" onValueChange={onValueChange} />);
    expect(readFieldText()).toBe('23:09');
    await userEvent.click(screen.getByRole('spinbutton', { name: /^minute/i }));
    await userEvent.keyboard('{ArrowUp}');
    expect(onValueChange).toHaveBeenLastCalledWith('23:10');
  });
});
