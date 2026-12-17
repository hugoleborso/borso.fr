import { isStageObject, STAGE_OBJECTS } from '@domain/stage-plot.core';
import { describe, expect, it } from 'vitest';
import stageCables from '../assets/stage-cables.json';
import stageObjects from '../assets/stage-objects.json';
import {
  findStageCable,
  listConnectedObjects,
  listLitCables,
  listStageChannels,
  selectChannelKind,
  STAGE_CABLES,
  STAGE_CHANNELS,
} from './stage-wiring.core';

describe('the scene files', () => {
  it('draw every stage object the domain names, once', () => {
    const drawn = stageObjects.object.children
      .map((child) => child.name)
      .filter((name) => isStageObject(name));
    expect([...drawn, ...Object.keys(stageCables)].toSorted()).toEqual(
      [...STAGE_OBJECTS].toSorted(),
    );
  });

  it('wire every cable they draw', () => {
    expect(STAGE_CABLES.map((cable) => cable.object).toSorted()).toEqual(
      Object.keys(stageCables).toSorted(),
    );
  });
});

describe('findStageCable', () => {
  it('finds a cable, and nothing for another object', () => {
    expect(findStageCable('cable-a4')).toEqual({
      object: 'cable-a4',
      kind: 'jack',
      from: 'guitar-receiver',
      to: 'console',
      channel: 'A4',
      isTaped: false,
    });
    expect(findStageCable('cable-m1')).toMatchObject({
      kind: 'xlr',
      from: 'console',
      to: 'centre-monitor',
      isTaped: true,
    });
    expect(findStageCable('console')).toBeNull();
    expect(findStageCable(null)).toBeNull();
  });
});

describe('listLitCables', () => {
  it('lights a cable alone', () => {
    expect(listLitCables('cable-3')).toEqual(['cable-3']);
  });

  it('lights the cables plugged into an object, at either end', () => {
    expect(listLitCables('keyboard')).toEqual(['cable-a1', 'cable-a2', 'cable-keyboard-power']);
    expect(listLitCables('bass-di')).toEqual(['cable-8', 'cable-receiver-to-di']);
  });

  it('lights the cables the tape holds down', () => {
    expect(listLitCables('cable-tape')).toEqual([
      'cable-1',
      'cable-2',
      'cable-3',
      'cable-4',
      'cable-6',
      'cable-7',
      'cable-11',
      'cable-12',
      'cable-a1',
      'cable-a2',
      'cable-m1',
      'cable-m2',
    ]);
  });
});

describe('listConnectedObjects', () => {
  it('gives both ends of a cable', () => {
    expect(listConnectedObjects('cable-m2')).toEqual(['console', 'right-monitor']);
  });

  it('gives the cables of an object, then what holds it', () => {
    expect(listConnectedObjects('lead-voice-mic')).toEqual(['cable-3', 'lead-voice-mic-stand']);
  });

  it('gives what a stand holds', () => {
    expect(listConnectedObjects('guitar-stand')).toEqual(['guitar']);
  });

  it.each([
    ['guitar-voice-mic-stand', 'guitar-voice-mic'],
    ['bass-voice-mic-stand', 'bass-voice-mic'],
    ['drums-voice-mic-stand', 'drums-voice-mic'],
    ['piano-voice-mic-stand', 'piano-voice-mic'],
    ['guitar-amp-mic-stand', 'guitar-amp-mic'],
    ['kick-mic-stand', 'kick-mic'],
    ['snare-mic-stand', 'snare-mic'],
    ['bass-stand', 'bass'],
    ['keyboard-stand', 'keyboard'],
    ['sustain-pedal', 'keyboard'],
  ] as const)('ties %s to %s', (support, held) => {
    expect(listConnectedObjects(support)).toEqual([held]);
  });
});

describe('listStageChannels', () => {
  it('names the channels an object feeds', () => {
    expect(listStageChannels('keyboard')).toEqual(['A1', 'A2']);
    expect(listStageChannels('cable-7')).toEqual(['7']);
    expect(listStageChannels('right-monitor')).toEqual(['M2']);
  });

  it('names none for the console or an unplugged object', () => {
    expect(listStageChannels('console')).toEqual([]);
    expect(listStageChannels('guitar-amp')).toEqual([]);
  });
});

describe('STAGE_CHANNELS', () => {
  it('lists the inputs, the AUX inputs, then the outputs', () => {
    expect(STAGE_CHANNELS).toEqual([
      { channel: '1', kind: 'input', source: 'guitar-amp-mic' },
      { channel: '2', kind: 'input', source: 'guitar-voice-mic' },
      { channel: '3', kind: 'input', source: 'lead-voice-mic' },
      { channel: '4', kind: 'input', source: 'drums-voice-mic' },
      { channel: '6', kind: 'input', source: 'kick-mic' },
      { channel: '7', kind: 'input', source: 'snare-mic' },
      { channel: '8', kind: 'input', source: 'bass-di' },
      { channel: '11', kind: 'input', source: 'bass-voice-mic' },
      { channel: '12', kind: 'input', source: 'piano-voice-mic' },
      { channel: 'A1', kind: 'aux', source: 'keyboard' },
      { channel: 'A2', kind: 'aux', source: 'keyboard' },
      { channel: 'A4', kind: 'aux', source: 'guitar-receiver' },
      { channel: 'M1', kind: 'output', source: 'centre-monitor' },
      { channel: 'M2', kind: 'output', source: 'right-monitor' },
    ]);
  });

  it('reads the kind from the channel name', () => {
    expect(['3', 'A2', 'M1'].map(selectChannelKind)).toEqual(['input', 'aux', 'output']);
  });
});
