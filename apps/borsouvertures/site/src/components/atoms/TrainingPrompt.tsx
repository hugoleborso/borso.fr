interface TrainingPromptProps {
  text: string;
}

// @FollowsBlueprint atom-plain
export function TrainingPrompt({ text }: TrainingPromptProps) {
  return <p className="flex-1 min-w-0 text-lg font-bold leading-tight text-balance">{text}</p>;
}
