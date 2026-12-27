import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { TextBox } from '../atoms/TextBox';

interface NameHeaderProps {
  readonly label: string;
  readonly value: string;
  readonly placeholder: string;
  readonly maxLength: number;
  readonly onType: (value: string) => void;
  readonly onBack: () => void;
  readonly children?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function NameHeader({
  label,
  value,
  placeholder,
  maxLength,
  onType,
  onBack,
  children,
}: NameHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex min-h-14 shrink-0 items-center gap-1.5 sideways:min-h-12 pr-2.5 pl-2 max-[22.5rem]:gap-1 max-[22.5rem]:px-1 lg:gap-3 lg:-ml-3 lg:px-0 lg:pt-4 lg:pb-3">
      <Button
        variant="bare"
        size="icon"
        aria-label={t('common.back')}
        title={t('common.back')}
        onClick={onBack}
      >
        <Icon name="back" className="size-8" />
      </Button>
      <TextBox
        look="heading"
        label={label}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onType={onType}
      />
      {children}
    </header>
  );
}
