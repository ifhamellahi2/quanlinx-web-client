import type { ComponentType } from "react";
import { SelectField, TextInput, Toggle } from "../../components/ui/Primitives";
import type { FieldDefinition } from "../../types/domain";

export type FieldValue = string | number | boolean | undefined;

export interface FieldRendererProps {
  field: FieldDefinition;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}

export type FieldRenderer = ComponentType<FieldRendererProps>;

const fieldRegistry = new Map<FieldDefinition["type"], FieldRenderer>();

export function registerFieldRenderer(type: FieldDefinition["type"], renderer: FieldRenderer) {
  const previous = fieldRegistry.get(type);
  fieldRegistry.set(type, renderer);
  return () => {
    if (fieldRegistry.get(type) === renderer) {
      if (previous) fieldRegistry.set(type, previous);
      else fieldRegistry.delete(type);
    }
  };
}

export function getFieldRenderer(type: FieldDefinition["type"]) {
  return fieldRegistry.get(type);
}

registerFieldRenderer("char", ({ field, value, onChange }) => (
  <TextInput
    label={field.label}
    required={field.required}
    value={typeof value === "string" ? value : ""}
    readOnly={field.readonly}
    onChange={(event) => onChange(event.target.value)}
  />
));

registerFieldRenderer("email", ({ field, value, onChange }) => (
  <TextInput
    label={field.label}
    required={field.required}
    type="email"
    value={typeof value === "string" ? value : ""}
    readOnly={field.readonly}
    onChange={(event) => onChange(event.target.value)}
  />
));

registerFieldRenderer("phone", ({ field, value, onChange }) => (
  <TextInput
    label={field.label}
    required={field.required}
    type="tel"
    value={typeof value === "string" ? value : ""}
    readOnly={field.readonly}
    onChange={(event) => onChange(event.target.value)}
  />
));

registerFieldRenderer("money", ({ field, value, onChange }) => (
  <TextInput
    label={`${field.label} (PKR)`}
    required={field.required}
    type="number"
    value={typeof value === "number" ? value : ""}
    readOnly={field.readonly}
    onChange={(event) => {
      const next = event.target.valueAsNumber;
      onChange(Number.isNaN(next) ? undefined : next);
    }}
  />
));

registerFieldRenderer("selection", ({ field, value, onChange }) => (
  <SelectField
    label={field.label}
    value={typeof value === "string" ? value : ""}
    onValueChange={onChange}
    disabled={field.readonly}
    options={(field.options ?? []).map((option) => ({ value: option, label: option }))}
  />
));

registerFieldRenderer("boolean", ({ field, value, onChange }) => (
  <Toggle
    label={field.label}
    checked={value === true}
    disabled={field.readonly}
    onChange={onChange}
  />
));

registerFieldRenderer("date", ({ field, value, onChange }) => (
  <TextInput
    label={field.label}
    required={field.required}
    type="date"
    value={typeof value === "string" ? value : ""}
    readOnly={field.readonly}
    onChange={(event) => onChange(event.target.value)}
  />
));

export function RegisteredField({
  field,
  values,
  value,
  onChange,
}: {
  field: FieldDefinition;
  values: Record<string, FieldValue>;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}) {
  if (field.visibleWhen && values[field.visibleWhen.field] !== field.visibleWhen.equals) return null;
  const Renderer = getFieldRenderer(field.type);
  if (!Renderer) return null;
  return <Renderer field={field} value={value} onChange={onChange} />;
}
