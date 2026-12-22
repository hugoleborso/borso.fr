import { TableButton } from '@site/components/atoms/TableButton';

interface ConfirmLeaveRowProps {
  readonly question: string;
  readonly stayLabel: string;
  readonly leaveLabel: string;
  readonly isLeaving: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConfirmLeaveRow(props: ConfirmLeaveRowProps) {
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <p className="text-ink text-center text-sm text-balance" role="status">
        {props.question}
      </p>
      <div className="flex gap-2">
        <TableButton tone="paper" size="bar" onPress={props.onStay}>
          {props.stayLabel}
        </TableButton>
        <TableButton tone="danger" size="bar" isBusy={props.isLeaving} onPress={props.onLeave}>
          {props.leaveLabel}
        </TableButton>
      </div>
    </div>
  );
}
