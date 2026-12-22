interface TrainingPosterProps {
  text: string;
  size: number;
  fieldClass: string;
}

// @FollowsBlueprint atom-plain
export function TrainingPoster({ text, size, fieldClass }: TrainingPosterProps) {
  return (
    <div className="flex shrink-0 self-center -mx-4 roomy:mx-0">
      <div className={fieldClass} style={{ width: `${size}px`, height: `${size}px` }}>
        <p className="flex items-end h-full p-6 text-3xl font-heading font-heavy leading-tight tracking-heading text-balance hyphens-auto break-words">
          {text}
        </p>
      </div>
    </div>
  );
}
