// @vitest-environment jsdom
import { UNPLACED_GEAR } from '@domain/stage-plot.core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { stubLayout } from '../molecules/layout.test-utils';
import { type StageCardItem, StageItemCard } from './StageItemCard';

const LIGHTS: StageCardItem = {
  ...UNPLACED_GEAR,
  id: '00000003-7777-4777-8777-777777777777',
  label: 'Ceiling lights',
  status: 'asked_of_venue',
  memberId: null,
  position: 0,
  stageObject: 'stage-lights',
  note: 'The venue runs them.',
};

function renderCard(item: StageCardItem): void {
  render(
    <StageItemCard
      item={item}
      cableMetres={null}
      connectedItems={[]}
      members={[]}
      venueName="Le Garage"
      onSelect={() => undefined}
      onShowWholeList={() => undefined}
      onHoldingChange={() => undefined}
      onInstalledChange={() => undefined}
      onEdit={() => undefined}
    />,
  );
}

// @FollowsBlueprint test-component-render
describe('StageItemCard', () => {
  afterEach(cleanup);

  it('gives a fixed object of the venue nothing to hold, install or edit', () => {
    renderCard(LIGHTS);
    expect(screen.getByText('The venue runs them.')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('opens a note cut at two lines whole in the text viewer', () => {
    const restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 80 });
    renderCard(LIGHTS);
    fireEvent.click(screen.getByRole('button', { name: /^Read it all/ }));
    expect(screen.getAllByText('The venue runs them.')).toHaveLength(2);
    restoreLayout();
  });

  it('gives any other object the three', () => {
    renderCard({ ...LIGHTS, stageObject: 'lead-voice-mic' });
    expect(screen.getByRole('combobox')).toBeTruthy();
    expect(screen.getByRole('checkbox')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
  });

  it('stacks a field under its label on a phone on its side or 320 px wide, so the name of a holder is never cut in two', () => {
    renderCard({ ...LIGHTS, stageObject: 'lead-voice-mic' });
    const field = screen.getByText('Who has it').parentElement;
    expect(field?.classList.contains('flex-col')).toBe(true);
    const rowClasses = [...(field?.classList ?? [])].filter((name) => name.endsWith('flex-row'));
    expect(rowClasses).toEqual(['portrait:short-screen:min-[22.5rem]:flex-row']);
  });

  it('does not say that nobody has an object whose holder it cannot name', () => {
    renderCard({ ...LIGHTS, stageObject: 'lead-voice-mic', status: 'have', memberId: 'member-1' });
    const holder = screen.getByRole<HTMLSelectElement>('combobox');
    expect(holder.value).toBe('member-1');
    expect(holder.selectedOptions[0]?.textContent).toBe('');
  });
});
