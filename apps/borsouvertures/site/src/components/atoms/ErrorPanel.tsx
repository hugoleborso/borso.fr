import { DisplayTitle } from './DisplayTitle';
import { ACTIVE_BUTTON_CLASS } from './buttonStyles';

interface ErrorPanelProps {
  title: string;
  message: string;
  reloadLabel: string;
  onReload: () => void;
}

// @FollowsBlueprint atom-plain
export function ErrorPanel({ title, message, reloadLabel, onReload }: ErrorPanelProps) {
  return (
    <div className="pt-3" role="alert">
      <div className="mb-3">
        <DisplayTitle text={title} size="section" />
      </div>
      <p className="my-4">{message}</p>
      <button type="button" className={ACTIVE_BUTTON_CLASS} onClick={onReload}>
        {reloadLabel}
      </button>
    </div>
  );
}
