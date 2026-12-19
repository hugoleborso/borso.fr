import { describe, expect, it } from 'vitest';
import { STAGE_CHANNELS } from '../../lib/stage-wiring.core';
import {
  formatChannelOption,
  listChannelChoices,
  NO_CHANNEL_CHOICE,
  readChannelChoice,
  selectChannelChoice,
  selectChannelSourceNameKey,
  selectStageObjectChange,
} from './gear-channel.core';

const EVERY_SOURCE_CHANNELS = [
  '1',
  '2',
  '3',
  '4',
  '6',
  '7',
  '8',
  '11',
  '12',
  'A1 · A2',
  'A4',
  'M1',
  'M2',
] as const;

function listOfferedChannels(
  items: Parameters<typeof listChannelChoices>[0],
  ownStageObject: Parameters<typeof listChannelChoices>[1],
): readonly string[] {
  return listChannelChoices(items, ownStageObject).map((choice) => choice.channels);
}

// @FollowsBlueprint test-pure-unit
describe('listChannelChoices', () => {
  it('offers one choice per source in patch order, with its channels and its name', () => {
    const choices = listChannelChoices([], null);
    expect(choices.map((choice) => choice.channels)).toEqual(EVERY_SOURCE_CHANNELS);
    expect(choices[2]).toEqual({
      source: 'lead-voice-mic',
      channels: '3',
      sourceNameKey: 'gear.channelField.sources.leadVoiceMic',
    });
    expect(choices[9]).toEqual({
      source: 'keyboard',
      channels: 'A1 · A2',
      sourceNameKey: 'gear.channelField.sources.keyboard',
    });
  });

  it('hides a channel another item already holds', () => {
    const leadMic = [{ stageObject: 'lead-voice-mic' } as const];
    expect(listOfferedChannels(leadMic, null)).not.toContain('3');
    expect(listOfferedChannels(leadMic, null)).toHaveLength(EVERY_SOURCE_CHANNELS.length - 1);
  });

  it('hides a source that takes two channels once another item holds it', () => {
    const keyboard = [{ stageObject: 'keyboard' } as const];
    expect(listOfferedChannels(keyboard, null)).not.toContain('A1 · A2');
  });

  it('keeps every channel when the other items sit on no channel', () => {
    const offPatch = [{ stageObject: 'cable-3' }, { stageObject: null }] as const;
    expect(listOfferedChannels(offPatch, null)).toEqual(EVERY_SOURCE_CHANNELS);
  });

  it('keeps the edited item its own channel', () => {
    const mic = { stageObject: 'lead-voice-mic' } as const;
    expect(listOfferedChannels([mic], mic.stageObject)).toEqual(EVERY_SOURCE_CHANNELS);
  });

  it('keeps the edited item its own channel when another item shares its source', () => {
    const mic = { stageObject: 'lead-voice-mic' } as const;
    const spare = { stageObject: 'lead-voice-mic' } as const;
    expect(listOfferedChannels([mic, spare], mic.stageObject)).toContain('3');
  });

  it('hides from the edited item a channel another item holds', () => {
    const mic = { stageObject: 'lead-voice-mic' } as const;
    const kick = { stageObject: 'kick-mic' } as const;
    expect(listOfferedChannels([mic, kick], mic.stageObject)).not.toContain('6');
  });
});

describe('selectChannelSourceNameKey', () => {
  it('names every channel source', () => {
    const named = STAGE_CHANNELS.map(selectChannelSourceNameKey);
    expect(named.every((key) => key.startsWith('gear.channelField.sources.'))).toBe(true);
  });

  it('falls back on the channel kind for a source with no name', () => {
    expect(selectChannelSourceNameKey({ channel: '5', kind: 'input', source: 'console' })).toBe(
      'gear.stage.channel.input',
    );
  });
});

describe('selectChannelChoice', () => {
  it('opens on the source of an item on the patch', () => {
    expect(selectChannelChoice('lead-voice-mic')).toBe('lead-voice-mic');
    expect(selectChannelChoice('keyboard')).toBe('keyboard');
  });

  it('opens on no channel for an item off the patch', () => {
    expect(selectChannelChoice('console')).toBe(NO_CHANNEL_CHOICE);
    expect(selectChannelChoice('cable-3')).toBe(NO_CHANNEL_CHOICE);
    expect(selectChannelChoice(null)).toBe(NO_CHANNEL_CHOICE);
  });
});

describe('readChannelChoice', () => {
  it('reads the source picked', () => {
    expect(readChannelChoice('lead-voice-mic', null)).toBe('lead-voice-mic');
    expect(readChannelChoice('right-monitor', 'kick-mic')).toBe('right-monitor');
  });

  it('reads a value off the patch as no channel', () => {
    expect(readChannelChoice('console', 'kick-mic')).toBeNull();
  });

  it('keeps a place off the patch when the field is left on no channel', () => {
    expect(readChannelChoice(NO_CHANNEL_CHOICE, 'console')).toBe('console');
    expect(readChannelChoice(NO_CHANNEL_CHOICE, 'cable-3')).toBe('cable-3');
  });

  it('keeps the source when the field is left on its channel', () => {
    expect(readChannelChoice('keyboard', 'keyboard')).toBe('keyboard');
  });

  it('clears the source when no channel replaces a channel', () => {
    expect(readChannelChoice(NO_CHANNEL_CHOICE, 'lead-voice-mic')).toBeNull();
  });

  it('places an item off the patch on the channel picked', () => {
    expect(readChannelChoice('lead-voice-mic', 'console')).toBe('lead-voice-mic');
  });
});

describe('selectStageObjectChange', () => {
  it('sends nothing when the place is unchanged', () => {
    expect(selectStageObjectChange('console', 'console')).toStrictEqual({});
    expect(selectStageObjectChange(null, null)).toStrictEqual({});
  });

  it('sends the new place, cleared or not', () => {
    expect(selectStageObjectChange(null, 'kick-mic')).toStrictEqual({ stageObject: 'kick-mic' });
    expect(selectStageObjectChange('kick-mic', null)).toStrictEqual({ stageObject: null });
  });
});

describe('formatChannelOption', () => {
  it('writes the channels, then what plugs into them, as the Channels tab does', () => {
    expect(formatChannelOption('A1 · A2', 'Keyboard')).toBe('A1 · A2 · Keyboard');
  });
});
