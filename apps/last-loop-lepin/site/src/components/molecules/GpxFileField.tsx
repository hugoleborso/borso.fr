import { useTranslation } from 'react-i18next';
import { formatKilobytes } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import { ErrorText } from '../atoms/ErrorText';
import { FileInput } from '../atoms/FileInput';
import { Label } from '../atoms/Label';
import { Show } from '../atoms/Show';

export type GpxErrorKey =
  | 'admin.setup.gpx-missing'
  | 'admin.setup.gpx-empty'
  | 'admin.setup.gpx-unreadable';

interface GpxFileFieldProps {
  readonly id: string;
  readonly label: string;
  readonly file: File | null;
  readonly onFileChange: (file: File | null) => void;
  readonly required: boolean;
  readonly errorKey: GpxErrorKey | null;
}

/**
 * @Blueprint molecule-field
 * @BlueprintName Molecule Form Field
 * @BlueprintUsage Use for one labelled form control with its error message.
 * @BlueprintDescription Composes the `Label`, `FileInput` and `ErrorText` atoms into one field, and owns no state: the picked file, whether it is required, and which error to show all arrive as props, so the form that owns the field state decides everything. The picked file is written inside the field, whole, and the error is gated by `Show` rather than a ternary, and it is a translation key union rather than a message, so the field never holds a user facing string.
 */
export function GpxFileField({
  id,
  label,
  file,
  onFileChange,
  required,
  errorKey,
}: GpxFileFieldProps) {
  const { t } = useTranslation();
  const [chosenFile = null] = listPresent(file).map(({ name, size }) =>
    t('admin.setup.gpx-file-summary', { name, kilobytes: formatKilobytes(size) }),
  );
  return (
    <div className="flex flex-col gap-1.5 short:gap-0.5 short:in-data-[tight=true]:gap-0">
      <Label htmlFor={id}>{label}</Label>
      <FileInput
        id={id}
        chooseLabel={t('common.choose-file')}
        chosenFile={chosenFile}
        onFileChange={onFileChange}
        required={required}
      />
      <Show when={errorKey !== null}>
        <ErrorText>{t(errorKey ?? 'admin.setup.gpx-unreadable')}</ErrorText>
      </Show>
    </div>
  );
}
