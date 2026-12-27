'use client';

import * as Select from '@radix-ui/react-select';
import {
  Children,
  isValidElement,
  useRef,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import {
  Check,
  ChevronDown,
} from 'lucide-react';

type OptionProps = {
  children?: ReactNode;
  disabled?: boolean;
  value?: string;
};

type OptionMenuSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'children' | 'onChange' | 'value' | 'defaultValue'
> & {
  children: ReactNode;
  defaultValue?: string | number | readonly string[];
  onChange?: SelectHTMLAttributes<HTMLSelectElement>['onChange'];
  onValueChange?: (value: string) => void;
  value?: string | number | readonly string[];
  variant?: 'app' | 'auth' | 'admin';
};

export function OptionMenuSelect({
  children,
  className,
  defaultValue,
  disabled,
  name,
  onChange,
  onValueChange,
  required,
  value,
  variant = 'app',
  ...props
}: OptionMenuSelectProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const options = Children.toArray(children)
    .filter((child) => isValidElement<OptionProps>(child))
    .map((child) => ({
      disabled: child.props.disabled,
      label: child.props.children,
      value: child.props.value === undefined
        ? ''
        : String(child.props.value),
    }));
  const placeholder = options.find((option) => option.value === '')?.label;
  const items = options.filter((option) => option.value !== '');
  const selectedValue = value !== undefined ? value : defaultValue;
  const isEmpty = selectedValue === undefined || selectedValue === '';

  function handleValueChange(nextValue: string) {
    if (triggerRef.current) {
      triggerRef.current.dataset.optionMenuEmpty = 'false';
    }

    onValueChange?.(nextValue);
    onChange?.({
      target: {
        value: nextValue,
      },
      currentTarget: {
        value: nextValue,
      },
    } as React.ChangeEvent<HTMLSelectElement>);
  }

  return (
    <Select.Root
      defaultValue={defaultValue ? String(defaultValue) : undefined}
      disabled={disabled}
      name={name}
      onValueChange={handleValueChange}
      required={required}
      value={value !== undefined ? String(value) : undefined}
    >
      <Select.Trigger
        aria-label={props['aria-label']}
        aria-required={required || undefined}
        className={`option-menu-trigger option-menu-${variant} ${className ?? ''}`}
        data-option-menu-empty={isEmpty ? 'true' : 'false'}
        data-option-menu-trigger={name ?? props.id}
        id={props.id}
        ref={triggerRef}
      >
        <Select.Value placeholder={placeholder as string | undefined} />
        <Select.Icon asChild>
          <ChevronDown aria-hidden="true" className="option-menu-chevron" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className={`option-menu-content option-menu-${variant}`}
          position="popper"
          sideOffset={6}
        >
          <Select.Viewport className="option-menu-viewport">
            {items.map((option) => (
              <Select.Item
                className="option-menu-item"
                disabled={option.disabled}
                key={option.value}
                value={option.value}
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="option-menu-indicator">
                  <Check aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
