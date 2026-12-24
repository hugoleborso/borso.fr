import clsx from 'clsx';
import { INPUT_CLASS } from './Input';
import { Show } from './Show';

interface FileInputProps {
  readonly id: string;
  readonly chooseLabel: string;
  readonly chosenFile: string | null;
  readonly onFileChange: (file: File | null) => void;
  readonly accept?: string;
  readonly capture?: 'user' | 'environment';
  readonly required?: boolean;
}

// @FollowsBlueprint atom-plain
export function FileInput({
  id,
  chooseLabel,
  chosenFile,
  onFileChange,
  accept,
  capture,
  required = false,
}: FileInputProps) {
  return (
    <div className="relative outline-offset-2 outline-ink focus-within:outline-2">
      <span className={clsx(INPUT_CLASS, 'flex items-center')}>
        <Show when={chosenFile === null}>
          <span className="border-2 border-ink bg-bg-elev px-2 text-[12px] font-medium">
            {chooseLabel}
          </span>
        </Show>
        <span className="min-w-0 break-words">{chosenFile}</span>
      </span>
      <input
        id={id}
        type="file"
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        accept={accept}
        capture={capture}
        required={required}
        onClick={(event) => {
          const field = event.currentTarget;
          if (chosenFile === null) field.value = '';
        }}
        onChange={(event) => {
          onFileChange(event.target.files?.[0] ?? null);
        }}
      />
    </div>
  );
}
