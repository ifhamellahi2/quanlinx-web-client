import * as Popover from "@radix-ui/react-popover";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Checkbox } from "./Primitives";
import { Icon } from "./Icon";

export interface MultiSelectOption {
  value: string;
  label: string;
}

export function MultiSelectField({
  label,
  options,
  value,
  onChange,
  disabled = false,
  placeholder = "Select options",
}: {
  label: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const selectedLabels = options.filter((option) => value.includes(option.value)).map((option) => option.label);
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <Popover.Root>
        <Popover.Trigger className="select-trigger multi-select-trigger" disabled={disabled}>
          <span className={selectedLabels.length ? "" : "text-secondary"}>
            {selectedLabels.length ? selectedLabels.join(", ") : placeholder}
          </span>
          <Icon icon={ArrowDown01Icon} size={16} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="multi-select-content" align="start" sideOffset={4}>
            {options.map((option) => (
              <Checkbox
                key={option.value}
                label={option.label}
                checked={value.includes(option.value)}
                onChange={(checked) => onChange(
                  checked
                    ? [...value, option.value]
                    : value.filter((selected) => selected !== option.value),
                )}
              />
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
