import { Input, type InputKind } from '../atoms/Input';
import { Label } from '../atoms/Label';

type FieldLimit =
  | { readonly type: 'number'; readonly maximumLength?: never }
  | { readonly type?: Exclude<InputKind, 'number'>; readonly maximumLength: number };

type FormFieldProps = FieldLimit & {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onBlur?: () => void;
  readonly required?: boolean;
  readonly minimumLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly step?: number;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly autoComplete?: string;
  readonly style?: React.CSSProperties;
};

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
      className="flex flex-col gap-1.5 sideways:in-data-[labels=beside-sideways]:flex-row sideways:in-data-[labels=beside-sideways]:items-center sideways:in-data-[labels=beside-sideways]:gap-2 sideways:in-data-[labels=beside-sideways]:[&>label]:w-24 sideways:in-data-[labels=beside-sideways]:[&>label]:shrink-0 short:in-data-[labels=beside]:flex-row short:in-data-[labels=beside]:items-center short:in-data-[labels=beside]:gap-2 short:in-data-[labels=beside]:[&>label]:w-24 short:in-data-[labels=beside]:[&>label]:shrink-0 short:gap-0.5 sideways:gap-0 short:in-data-[tight=true]:gap-0"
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
