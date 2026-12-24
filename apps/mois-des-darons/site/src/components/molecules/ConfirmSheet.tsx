import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon, type IconName } from '../atoms/Icon';
import { Sheet } from './Sheet';

interface ConfirmSheetProps {
  readonly question: string;
  readonly icon: IconName;
  readonly action: string;
  readonly failure?: unknown;
  readonly isDisabled?: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConfirmSheet({
  question,
  icon,
  action,
  failure = null,
  isDisabled = false,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  return (
    <Sheet title={question} onClose={onClose}>
      <FailureNote failure={failure} />
      <Button size="lg" disabled={isDisabled} onClick={onConfirm}>
        <Icon name={icon} />
        {action}
      </Button>
    </Sheet>
  );
}
