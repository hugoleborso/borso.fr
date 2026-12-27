interface FailureMessageProps {
  message: string;
}

// @FollowsBlueprint atom-plain
export function FailureMessage({ message }: FailureMessageProps) {
  return (
    <p className="px-3 py-2 rounded-md bg-missed text-on-missed text-sm font-bold" role="alert">
      {message}
    </p>
  );
}
