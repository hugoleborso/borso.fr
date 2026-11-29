import type { JSX } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

export interface AssistantGrantRowLabels {
  readonly createdOn: string;
  readonly lastUse: string;
  readonly revoke: string;
  readonly revokeLabel: string;
  readonly confirm: string;
  readonly cancel: string;
}

export interface AssistantGrantRowProps {
  readonly clientName: string;
  readonly labels: AssistantGrantRowLabels;
  readonly isConfirming: boolean;
  readonly onAskRevoke: () => void;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

// @FollowsBlueprint molecule-presentational
export function AssistantGrantRow({
  clientName,
  labels,
  isConfirming,
  onAskRevoke,
  onConfirm,
  onCancel,
}: AssistantGrantRowProps): JSX.Element {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-14 py-2 border-b border-line last:border-b-0">
      <Icon name="laptop" size={20} className="text-patina" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-body-sm font-semibold text-ink break-words">{clientName}</p>
        <p className="m-0 text-caption text-ink-muted">{labels.createdOn}</p>
        <p className="m-0 text-caption text-ink-muted">{labels.lastUse}</p>
      </div>
      {isConfirming ? (
        <div className="flex w-full justify-end gap-2 sm:w-auto">
          <Button size="sm" variant="quiet" onClick={onCancel}>
            {labels.cancel}
          </Button>
          <Button size="sm" variant="danger" onClick={onConfirm}>
            {labels.confirm}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="secondary" aria-label={labels.revokeLabel} onClick={onAskRevoke}>
          {labels.revoke}
        </Button>
      )}
    </li>
  );
}
