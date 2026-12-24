import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Sheet } from './Sheet';

interface ConfirmSheetProps {
  readonly question: string;
  readonly icon: IconName;
  readonly action: string;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConfirmSheet({ question, icon, action, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet title={question} onClose={onClose}>
      <Button size="lg" onClick={onConfirm}>
        <Icon name={icon} />
        {action}
      </Button>
    </Sheet>
  );
}
