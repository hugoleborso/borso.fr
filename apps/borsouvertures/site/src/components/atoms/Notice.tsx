interface NoticeAction {
  label: string;
  onActivate: () => void;
}

interface NoticeProps {
  message: string;
  action?: NoticeAction;
}

const ACTION_CLASS =
  'shrink-0 min-h-12 short:min-h-11 px-3 rounded-choice border-2 border-on-signal text-on-signal font-bold ' +
  'active:scale-[0.98]';

// @FollowsBlueprint atom-plain
export function Notice({ message, action }: NoticeProps) {
  return (
    <div
      className="relative z-1 w-full max-w-xl mx-auto flex items-center justify-between gap-3 px-3 py-2.5 short:py-1.5 short:has-[button]:py-1 shorter:has-[button]:py-0.5 rounded-card bg-signal text-on-signal font-medium"
      role="status"
      data-band
    >
      <p>{message}</p>
      {action === undefined ? null : (
        <button type="button" className={ACTION_CLASS} onClick={action.onActivate}>
          {action.label}
        </button>
      )}
    </div>
  );
}
