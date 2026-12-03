import { FieldControl } from "../engine/fields/FieldControl";
import type { FieldDefinition } from "../engine/contracts";
import { Badge, Button } from "../components/ui/Primitives";
// Settings fields reuse the engine's FieldControl widgets, whose presentation
// lives in engine.css; the engine view pages import it themselves.
import "../engine/engine.css";
import type { SettingDefinition, SettingValue } from "./contracts";
import { scopeLabel } from "./contracts";
import type { SettingEvaluation, SettingEvaluationContext } from "./dependencies";

interface Props {
  setting: SettingDefinition;
  value: SettingValue;
  evaluation: SettingEvaluation;
  context: SettingEvaluationContext;
  invalid?: boolean;
  showScope?: boolean;
  modified?: boolean;
  onChange: (value: SettingValue) => void;
  onReset: () => void;
}

function engineField(setting: SettingDefinition): FieldDefinition {
  const base: FieldDefinition = {
    name: setting.id,
    label: setting.label,
    type: "char",
    help: setting.help,
    placeholder: setting.placeholder,
    validation: setting.validation,
    options: setting.options,
    currency: "PKR",
    required: setting.required,
  };
  switch (setting.type) {
    case "boolean": return { ...base, type: "boolean", widget: "toggle" };
    case "text": return { ...base, type: "char", widget: "char" };
    case "longText": return { ...base, type: "text", widget: "long-text" };
    case "number": return { ...base, type: "integer", widget: "integer" };
    case "money": return { ...base, type: "money", widget: "money" };
    case "percent": return { ...base, type: "integer", widget: "percentage" };
    case "select": return { ...base, type: "selection", widget: "selection" };
    case "multiselect": return { ...base, type: "many2many", widget: "multi-select" };
    case "relation": return { ...base, type: "many2one", widget: "selection" };
    case "radio": return { ...base, type: "selection", widget: "radio" };
    case "date": return { ...base, type: "date", widget: "date" };
    case "time": return { ...base, type: "char", widget: "time" };
    case "file":
    case "image": return { ...base, type: "attachment" };
    case "unsupported": return { ...base, widget: setting.unsupportedType ?? "unsupported-setting" };
    default: return base;
  }
}

export function SettingsField({ setting, value, evaluation, context, invalid, showScope, modified, onChange, onReset }: Props) {
  if (!evaluation.visible) return null;

  const field = engineField(setting);
  const helpId = `${setting.id}-help`;
  const warningId = `${setting.id}-warning`;
  const describedBy = [setting.help ? helpId : null, evaluation.warning ? warningId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="setting-field" data-setting-id={setting.id} data-scope={setting.scope} data-modified={modified ? "true" : undefined}>
      <div className="setting-field__header">
        <div>
          <label className="setting-field__label" htmlFor={setting.readOnly ? undefined : setting.id}>
            {setting.label}
            {evaluation.required && <span className="setting-field__required" aria-label="required"> *</span>}
          </label>
          <div className="setting-field__meta">
            {showScope && <Badge tone={setting.scope === "installation" ? "iris" : setting.scope === "company" ? "sky" : "sage"}>{scopeLabel(setting.scope)}</Badge>}
            {setting.advanced && <Badge tone="neutral">Advanced</Badge>}
            {setting.type === "unsupported" && <Badge tone="warning">Unsupported type</Badge>}
            {evaluation.missingFeatures.length > 0 && <Badge tone="warning">Requires feature</Badge>}
            {evaluation.missingApps.length > 0 && <Badge tone="warning">Requires app</Badge>}
            {evaluation.conflicts.length > 0 && <Badge tone="danger">Conflict</Badge>}
            {!evaluation.editable && !setting.readOnly && <Badge tone="neutral">Read only</Badge>}
          </div>
        </div>
        {modified && setting.resettable !== false && !setting.readOnly && (
          <Button type="button" variant="ghost" className="button--sm" disabled={!evaluation.editable} onClick={onReset}>Reset</Button>
        )}
      </div>

      <p className="setting-field__description">{setting.description}</p>

      <div className="setting-field__control" id={`${setting.id}-control`} aria-describedby={describedBy}>
        {setting.type === "readonly" ? (
          <output id={setting.id} className="setting-field__readonly">{String(value ?? "—")}</output>
        ) : setting.type === "unsupported" ? (
          <div className="setting-field__unsupported" role="note">
            <p>This configuration came from metadata with a widget this client does not implement. Its value is preserved and remains discoverable.</p>
            <output className="setting-field__readonly">{String(value ?? "—")}</output>
            <code>Unsupported field or widget: {setting.unsupportedType ?? "unsupported"}</code>
          </div>
        ) : (
          <FieldControl
            field={field}
            value={value}
            options={setting.options}
            disabled={!evaluation.editable}
            readOnly={setting.readOnly}
            invalid={invalid}
            required={evaluation.required}
            companyId={context.companyId}
            role={context.role}
            onChange={(next) => onChange(next as SettingValue)}
          />
        )}
      </div>

      {setting.help && <p className="setting-field__help" id={helpId}>{setting.help}</p>}
      {evaluation.warning && <p className="setting-field__warning" id={warningId} role="status">{evaluation.warning}</p>}
      {setting.requiresFeatures?.length ? (
        <p className="setting-field__dependency">
          Depends on {setting.requiresFeatures.map((dependency) => dependency.label).join(", ")}.
        </p>
      ) : null}
      {setting.dependentRecords && <p className="setting-field__dependency">Affects {setting.dependentRecords}.</p>}
    </div>
  );
}
