// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n';
import { DatePickerField } from '../molecules/DatePickerField';
import { useEndFollowingStart } from './end-following-start.hook';

const BIDIRECTIONAL_ISOLATES = /[⁦-⁩]/g;

interface ScheduleProbeProps {
  readonly startsAt: string;
  readonly endsAt: string;
}

function ScheduleProbe({ startsAt, endsAt }: ScheduleProbeProps) {
  const [schedule, setSchedule] = useState({ startsAt, endsAt });
  const endFollowingStart = useEndFollowingStart();
  return (
    <>
      <DatePickerField
        id="start"
        label="Start"
        kind="date-time"
        value={schedule.startsAt}
        onValueChange={(next) => {
          setSchedule({
            startsAt: next,
            endsAt: endFollowingStart.followStart(schedule, next),
          });
        }}
        onBlur={endFollowingStart.releaseStart}
      />
      <DatePickerField
        id="end"
        label="End"
        kind="date-time"
        value={schedule.endsAt}
        onValueChange={(next) => {
          endFollowingStart.releaseStart();
          setSchedule((current) => ({ ...current, endsAt: next }));
        }}
      />
    </>
  );
}

function readField(name: string): string {
  return screen.getByRole('group', { name }).textContent.replaceAll(BIDIRECTIONAL_ISOLATES, '');
}

async function typeInSegment(field: string, segment: string, keys: string): Promise<void> {
  const group = screen.getByRole('group', { name: field });
  const target = group.querySelector(`[data-type="${segment}"]`);
  if (target === null) throw new Error(`no ${segment} segment in ${field}`);
  const user = userEvent.setup();
  await user.click(target);
  await user.keyboard(keys);
}

// @FollowsBlueprint test-component-render
describe('useEndFollowingStart', () => {
  afterEach(async () => {
    cleanup();
    await act(async () => {
      await i18next.changeLanguage('fr');
    });
  });

  it('moves the end with a year typed digit by digit, and keeps the race length', async () => {
    await act(async () => {
      await i18next.changeLanguage('fr');
    });
    render(<ScheduleProbe startsAt="2026-12-15T06:00" endsAt="2026-12-15T22:00" />);
    await typeInSegment('Start', 'year', '2027');
    expect(readField('Start')).toBe('15/12/2027 06:00');
    expect(readField('End')).toBe('15/12/2027 22:00');
  });

  it('never pushes an end typed by hand before the start', async () => {
    render(<ScheduleProbe startsAt="2027-05-21T08:00" endsAt="2027-05-21T20:00" />);
    await typeInSegment('End', 'day', '20');
    await typeInSegment('End', 'hour', '0000');
    expect(readField('End')).toBe('20/05/2027 00:00');
    await typeInSegment('Start', 'day', '22');
    expect(readField('Start')).toBe('22/05/2027 08:00');
    expect(readField('End')).toBe('20/05/2027 00:00');
  });

  it('keeps an end typed by hand through each digit of a new start year', async () => {
    render(<ScheduleProbe startsAt="2027-05-21T08:00" endsAt="2027-05-21T20:00" />);
    await typeInSegment('End', 'day', '20');
    await typeInSegment('End', 'hour', '0000');
    await typeInSegment('Start', 'year', '2028');
    expect(readField('Start')).toBe('21/05/2028 08:00');
    expect(readField('End')).toBe('20/05/2027 00:00');
  });

  it('follows the start again once the start field is left', async () => {
    render(<ScheduleProbe startsAt="2027-05-21T08:00" endsAt="2027-05-20T00:00" />);
    await typeInSegment('Start', 'day', '19');
    expect(readField('End')).toBe('20/05/2027 00:00');
    await typeInSegment('End', 'minute', '00');
    await typeInSegment('Start', 'day', '18');
    expect(readField('End')).toBe('19/05/2027 00:00');
  });
});
