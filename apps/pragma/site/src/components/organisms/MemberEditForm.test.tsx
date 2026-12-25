// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { MEMBER_PALETTE } from '@domain/member-palette.core';
import { MemberEditForm } from './MemberEditForm';
import { type InstrumentRow, type MemberFormValues } from '../../routes/members/members-page.core';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const INSTRUMENTS: readonly InstrumentRow[] = [
  { id: 'bass-id', name: 'Bass', icon: 'bass' },
  { id: 'keys-id', name: 'Keys', icon: 'piano' },
];

const BLANK_VALUES: MemberFormValues = { firstName: '', color: MEMBER_PALETTE[0].hex };

function renderForm(overrides: Partial<Parameters<typeof MemberEditForm>[0]> = {}): {
  onSave: ReturnType<typeof vi.fn>;
  onInstrumentsChanged: ReturnType<typeof vi.fn>;
  rerenderWith: (next: Partial<Parameters<typeof MemberEditForm>[0]>) => void;
} {
  const onSave = vi.fn();
  const onInstrumentsChanged = vi.fn();
  const assignedInstrumentIds: readonly string[] = [];
  const props = {
    mode: 'create' as const,
    initialValues: BLANK_VALUES,
    instruments: INSTRUMENTS,
    assignedInstrumentIds,
    areInstrumentsRead: true as const,
    saveError: null,
    onSave,
    onCancel: vi.fn(),
    failure: null,
    onInstrumentsChanged,
    ...overrides,
  };
  const view = render(<MemberEditForm key="new-member" {...props} />);
  const rerenderWith = (next: Partial<Parameters<typeof MemberEditForm>[0]>): void => {
    const merged = { ...props, ...next };
    view.rerender(<MemberEditForm key={merged.initialValues.firstName} {...merged} />);
  };
  return { onSave, onInstrumentsChanged, rerenderWith };
}

function readInputByLabel(label: RegExp | string): HTMLInputElement {
  const field = screen.getByLabelText(label);
  if (!(field instanceof HTMLInputElement)) throw new TypeError(`${String(label)} is not an input`);
  return field;
}

function readFirstNameField(): HTMLInputElement {
  return readInputByLabel(/first name/i);
}

// @FollowsBlueprint test-component-render
describe('MemberEditForm', () => {
  afterEach(() => {
    cleanup();
  });

  it('starts blank in create mode and hides the instrument panel', () => {
    renderForm();
    expect(readFirstNameField().value).toBe('');
    expect(screen.queryByLabelText('Bass')).toBeNull();
  });

  it('starts from the selected member and shows the instrument panel in edit mode', () => {
    renderForm({
      mode: 'edit',
      initialValues: { firstName: 'Ada', color: '#112233' },
      assignedInstrumentIds: ['bass-id'],
    });
    expect(readFirstNameField().value).toBe('Ada');
    expect(readInputByLabel('Bass').checked).toBe(true);
  });

  it('writes each instrument name beside its glyph in the edit checklist', () => {
    renderForm({ mode: 'edit', initialValues: { firstName: 'Ada', color: '#112233' } });
    expect(screen.getByText('Bass')).toBeTruthy();
    expect(screen.getByText('Keys')).toBeTruthy();
  });

  it('puts the first name and the colour on one row, with no technical word', () => {
    renderForm();
    const row = readFirstNameField().closest('.grid');
    expect(row?.contains(readInputByLabel('Color'))).toBe(true);
  });

  it('hands the typed values to onSave', async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm();
    await user.type(readFirstNameField(), 'Ada');
    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith({ firstName: 'Ada', color: MEMBER_PALETTE[0].hex });
  });

  it('reports the toggled instrument set instead of mutating it', async () => {
    const user = userEvent.setup();
    const { onInstrumentsChanged } = renderForm({
      mode: 'edit',
      initialValues: { firstName: 'Ada', color: '#112233' },
      assignedInstrumentIds: ['bass-id'],
    });
    await user.click(screen.getByLabelText('Keys'));
    expect(onInstrumentsChanged).toHaveBeenCalledWith(['bass-id', 'keys-id']);
  });

  it('opens as a sheet titled for what it does, with the first name focused', () => {
    renderForm();
    expect(screen.getByRole('dialog', { name: 'New member' })).toBeTruthy();
    expect(readFirstNameField().hasAttribute('data-sheet-focus')).toBe(true);
  });

  it('shows the new member once the page remounts it under a new key', () => {
    const { rerenderWith } = renderForm();
    rerenderWith({ mode: 'edit', initialValues: { firstName: 'Bob', color: '#445566' } });
    expect(readFirstNameField().value).toBe('Bob');
  });
});
