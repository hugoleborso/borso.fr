import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { buildBars, buildLight } from '../../../../test/board-content-utils';
import { buildBoardData } from '../../../../test/board-data-utils';
import { useBoardWording } from './board-wording.hook';

const DATA = buildBoardData();
const GARAGE = { color: '1', values: ['garage'], weight: 1 } as const;

// @FollowsBlueprint test-hook-probe
describe('useBoardWording', () => {
  it('writes each word of a board in the language of the reader', () => {
    const { current: wording } = renderHook(() => useBoardWording(DATA)).result;
    expect(wording.nameComponent(buildBars())).toBe('Points par daron');
    expect(wording.writeFigure('goal-share', 52)).toBe('52\u{A0}%');
    expect(wording.nameMeasure('active-days')).toBe('Jours actifs');
    expect(wording.nameBubbleSize('active-days')).toBe('taille : jours actifs');
    expect(wording.writeLight(buildLight(), { value: 52, isOn: true }).label).toBe('Mi-chemin');
    expect(wording.nameGroup('task', GARAGE)).toBe('Trier le garage');
    expect(wording.listCategoryNames('day', '2027-01-05')).toEqual(['5 janvier', '5']);
    expect(wording.nameDimension('weekday')).toBe('Jour de la semaine');
    expect(wording.nameValue('member', 'pantoufle')).toBe('Pantoufle');
    expect(wording.nameShare()).toBe('Part');
    expect(wording.writeShare(2, 3)).toBe('67\u{A0}%');
    expect(wording.writePosition({ dimension: 'day', mode: 'until' }, '2027-01-24')).toBe(
      "Jusqu'au 24 janvier",
    );
    expect(wording.writeAbsence('no-success')).toBe('Aucune réussite');
    expect(wording.writeRest(3)).toBe('et 3 autres');
  });

  it('says the new pseudo of a friend who changes it', () => {
    const { result, rerender } = renderHook(({ data }) => useBoardWording(data), {
      initialProps: { data: DATA },
    });
    const members = [{ id: 'pantoufle', pseudo: 'Charentaise', goalPoints: 60 }];
    rerender({ data: buildBoardData({ members }) });
    expect(result.current.nameValue('member', 'pantoufle')).toBe('Charentaise');
  });
});
