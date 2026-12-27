// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { listChannelChoices } from '../../routes/sessions/gear-channel.core';
import { type GearItemDraft, GearItemSheet, type GearItemSheetProps } from './GearItemSheet';

const BORSO = { id: 'cccccccc-3333-4333-8333-333333333333', firstName: 'Borso', color: '#2d5fa0' };
const COSYN = { id: 'dddddddd-4444-4444-8444-444444444444', firstName: 'Cosyn', color: '#fa8072' };
const EVERY_SOURCE = listChannelChoices([], null);
const SONO: GearItemDraft = {
  label: 'Sono',
  holding: { status: 'asked_of_venue', memberId: null },
  stageObject: null,
};

function readChannelField(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>('combobox', { name: 'Channel' });
}

function pickChannel(choice: string): void {
  fireEvent.change(readChannelField(), { target: { value: choice } });
}

async function saveEdited(saved: readonly GearItemDraft[]): Promise<GearItemDraft | undefined> {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(saved).toHaveLength(1));
  return saved[0];
}

function renderSheet(
  initial: GearItemDraft | null = null,
  channels = EVERY_SOURCE,
  lists: Pick<GearItemSheetProps, 'members'> = { members: [BORSO, COSYN] },
): GearItemDraft[] {
  const saved: GearItemDraft[] = [];
  render(
    <GearItemSheet
      members={lists.members}
      channels={channels}
      initial={initial}
      onSave={async (draft) => {
        saved.push(draft);
        await Promise.resolve();
      }}
      onDelete={null}
      onClose={() => undefined}
    />,
  );
  return saved;
}

// @FollowsBlueprint test-component-render
describe('the gear item sheet', () => {
  afterEach(() => {
    cleanup();
  });

  it('asks who has it with one choice for nobody, one for the venue and one per member', () => {
    renderSheet();
    const group = screen.getByRole('radiogroup', { name: 'Who has it' });
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('aria-label')),
    ).toEqual(['To find', 'Asked of the venue', 'Borso has it', 'Cosyn has it']);
    expect(within(group).getByRole('radio', { name: 'To find' })).toHaveProperty('checked', true);
  });

  it('saves the item as held by the member picked', async () => {
    const saved = renderSheet();
    fireEvent.change(screen.getByLabelText('Item'), { target: { value: 'Ampli basse' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Cosyn has it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toStrictEqual({
      label: 'Ampli basse',
      holding: { status: 'have', memberId: COSYN.id },
      stageObject: null,
    });
  });

  it('puts an item held by a member who left back to find, and saves it so', async () => {
    const held = { ...SONO, holding: { status: 'have', memberId: COSYN.id } } as const;
    const saved = renderSheet(held, EVERY_SOURCE, { members: [BORSO] });
    expect(screen.getByRole('radio', { name: 'To find' })).toHaveProperty('checked', true);
    expect((await saveEdited(saved))?.holding).toEqual({ status: 'to_find', memberId: null });
  });

  it('keeps the holder of an item while the members are unread', async () => {
    const held = { ...SONO, holding: { status: 'have', memberId: COSYN.id } } as const;
    const saved = renderSheet(held, EVERY_SOURCE, { members: undefined });
    expect((await saveEdited(saved))?.holding).toEqual(held.holding);
  });

  it('refuses a blank label and keeps the sheet open', async () => {
    const saved = renderSheet();
    fireEvent.change(screen.getByLabelText('Item'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Name the item.');
    expect(saved).toStrictEqual([]);
  });

  it('opens an item to edit on its label and its holder, with Save in place of Add', () => {
    renderSheet(SONO);
    expect(screen.getByRole('dialog', { name: 'Edit the item' })).toBeTruthy();
    expect(screen.getByLabelText('Item')).toHaveProperty('value', 'Sono');
    expect(screen.getByRole('radio', { name: 'Asked of the venue' })).toHaveProperty(
      'checked',
      true,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('asks for the channel after the holder, with no channel then one per source', () => {
    renderSheet();
    const holder = screen.getByRole('radiogroup', { name: 'Who has it' });
    const field = readChannelField();
    expect(holder.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const options = within(field)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toHaveLength(EVERY_SOURCE.length + 1);
    expect(options.slice(0, 4)).toEqual([
      'No channel',
      '1 · Guitar amp mic',
      '2 · Guitar vocal mic',
      '3 · Lead vocal mic',
    ]);
    expect(options).toContain('A1 · A2 · Keyboard');
    expect(options.at(-1)).toBe('M2 · Right monitor');
    expect(field.value).toBe('none');
  });

  it('offers only the channels it is given', () => {
    renderSheet(
      null,
      EVERY_SOURCE.filter(({ source }) => source !== 'lead-voice-mic'),
    );
    expect(
      within(readChannelField()).queryByRole('option', { name: '3 · Lead vocal mic' }),
    ).toBeNull();
  });

  it('saves a new item on the source of the channel picked', async () => {
    const saved = renderSheet();
    fireEvent.change(screen.getByLabelText('Item'), { target: { value: 'SM58' } });
    pickChannel('lead-voice-mic');
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]?.stageObject).toBe('lead-voice-mic');
  });

  it('opens an item on its channel, and keeps it when the field is left alone', async () => {
    const saved = renderSheet({ ...SONO, stageObject: 'keyboard' });
    expect(readChannelField().value).toBe('keyboard');
    expect((await saveEdited(saved))?.stageObject).toBe('keyboard');
  });

  it('opens an item off the patch on no channel, and keeps its place when left alone', async () => {
    const saved = renderSheet({ ...SONO, stageObject: 'console' });
    expect(readChannelField().value).toBe('none');
    expect((await saveEdited(saved))?.stageObject).toBe('console');
  });

  it('clears the place of an item taken off its channel', async () => {
    const saved = renderSheet({ ...SONO, stageObject: 'kick-mic' });
    pickChannel('none');
    expect((await saveEdited(saved))?.stageObject).toBeNull();
  });
});
