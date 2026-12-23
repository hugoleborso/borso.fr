import { describe, expect, it, vi } from 'vitest';
import { selectWrittenRow } from './written-row.utils';

// @FollowsBlueprint test-pure-unit
describe('selectWrittenRow', () => {
  it('answers the inserted row as new, without looking for another', async () => {
    const findExisting = vi.fn(() => Promise.resolve('existing'));
    await expect(selectWrittenRow('inserted', findExisting)).resolves.toStrictEqual({
      row: 'inserted',
      isNew: true,
    });
    expect(findExisting).not.toHaveBeenCalled();
  });

  it('answers the existing row as not new when the insert wrote nothing', async () => {
    await expect(
      selectWrittenRow(undefined, () => Promise.resolve('existing')),
    ).resolves.toStrictEqual({ row: 'existing', isNew: false });
  });

  it('fails when the row that refused the insert was deleted since', async () => {
    await expect(selectWrittenRow(undefined, () => Promise.resolve(null))).rejects.toThrow(
      'the row that refused the insert is gone',
    );
  });
});
