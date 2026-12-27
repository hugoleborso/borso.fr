import { Input, type InputKind } from '../atoms/Input';
import { Label } from '../atoms/Label';

interface FormFieldProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onBlur?: () => void;
  readonly type?: InputKind;
  readonly required?: boolean;
  readonly minimumLength?: number;
  readonly maximumLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly step?: number;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly autoComplete?: string;
  readonly style?: React.CSSProperties;
}

// @FollowsBlueprint molecule-field
export function FormField({
  id,
  label,
  value,
  onValueChange,
  onBlur,
  type,
  required,
  minimumLength,
  maximumLength,
  minimum,
  maximum,
  step,
  readOnly,
  disabled,
  autoComplete,
  style,
}: FormFieldProps) {
  return (
    <div
      className="flex flex-col gap-1.5 short:gap-0.5 short:in-data-[tight=true]:gap-0"
      style={style}
    >
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onValueChange={onValueChange}
        onBlur={onBlur}
        type={type}
        required={required}
        minimumLength={minimumLength}
        maximumLength={maximumLength}
        minimum={minimum}
        maximum={maximum}
        step={step}
        readOnly={readOnly}
        disabled={disabled}
        autoComplete={autoComplete}
      />
    </div>
  );
}
