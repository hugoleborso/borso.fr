import { BackupClient } from '@aws-sdk/client-backup';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../observability/wide-event.adapter';
import { listRecoveryPoints } from './backup-vault.client';

const CREATED_AT = new Date('2026-11-08T03:00:00.000Z');

function buildPoint(name: string) {
  return { RecoveryPointArn: `arn:${name}`, Status: 'COMPLETED', CreationDate: CREATED_AT };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('listRecoveryPoints', () => {
  it('reads every page and measures each one as a call to the vault', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const send = vi
      .spyOn(BackupClient.prototype, 'send')
      .mockImplementationOnce(() => ({ RecoveryPoints: [buildPoint('one')], NextToken: 'page-2' }))
      .mockImplementationOnce(() => ({
        RecoveryPoints: [buildPoint('two'), { Status: 'PARTIAL' }],
      }));

    const points = await runInWideEvent(
      {},
      async () => await listRecoveryPoints('vault', 'arn:db'),
    );

    expect(points).toStrictEqual([
      { recoveryPointArn: 'arn:one', status: 'COMPLETED', createdAt: CREATED_AT },
      { recoveryPointArn: 'arn:two', status: 'COMPLETED', createdAt: CREATED_AT },
    ]);
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        input: { BackupVaultName: 'vault', ByResourceArn: 'arn:db', NextToken: 'page-2' },
      }),
    );
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toMatchObject({
      'backup_vault.calls': 2,
      'backup_vault.failures': 0,
      'backup_vault.recovery_points': 2,
    });
  });
});
