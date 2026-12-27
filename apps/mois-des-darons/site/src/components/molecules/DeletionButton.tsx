import { type ComponentProps, useState } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { FailureNote } from '../atoms/FailureNote';
import { Sheet } from './Sheet';

interface Deletion {
  readonly error: unknown;
  readonly isPending: boolean;
  readonly reset: () => void;
}

interface DeletionButtonProps {
  readonly variant: ComponentProps<typeof Button>['variant'];
  readonly iconClassName?: string;
  readonly label: string;
  readonly question: string;
  readonly action: string;
  readonly canDelete?: boolean;
  readonly deletion?: Deletion;
  readonly onAsk?: () => void;
  readonly onConfirm: () => void;
}

// @FollowsBlueprint molecule-local-state
export function DeletionButton({
  variant,
  iconClassName = 'size-6',
  label,
  question,
  action,
  canDelete = true,
  deletion,
  onAsk,
  onConfirm,
}: DeletionButtonProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <>
      {canDelete ? (
        <Button
          variant={variant}
          size="icon"
          aria-label={label}
          title={label}
          onClick={() => {
            deletion?.reset();
            onAsk?.();
            setIsConfirming(true);
          }}
        >
          <Icon name="remove" className={iconClassName} />
        </Button>
      ) : null}
      {isConfirming ? (
        <Sheet
          title={question}
          onClose={() => {
            setIsConfirming(false);
          }}
        >
          <FailureNote failure={deletion?.error ?? null} />
          <Button size="lg" disabled={deletion?.isPending} onClick={onConfirm}>
            <Icon name="remove" />
            {action}
          </Button>
        </Sheet>
      ) : null}
    </>
  );
}
