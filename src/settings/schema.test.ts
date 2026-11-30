import { describe, expect, it } from "vitest";
import { parseSettingsCatalog } from "./schema";
import { settingsCatalog } from "./metadata";

const validCategory = {
  id: "test",
  label: "Test",
  description: "A valid test category.",
  sections: [{
    id: "section",
    label: "Section",
    groups: [{
      id: "group",
      label: "Group",
      fields: [{
        id: "test.enabled",
        label: "Enabled",
        description: "A boolean setting.",
        type: "boolean",
        scope: "company",
        defaultValue: false,
      }],
    }],
  }],
};

describe("settings metadata validation", () => {
  it("parses the shipped catalog and rejects unknown setting types", () => {
    expect(settingsCatalog.length).toBeGreaterThan(20);
    expect(parseSettingsCatalog([validCategory])).toHaveLength(1);
    expect(() => parseSettingsCatalog([{
      ...validCategory,
      sections: [{ ...validCategory.sections[0], groups: [{
        ...validCategory.sections[0].groups[0],
        fields: [{ ...validCategory.sections[0].groups[0].fields[0], type: "javascript" }],
      }] }],
    }])).toThrow(/Invalid settings metadata/);
  });

  it("rejects duplicate field ids and executable-looking conditions", () => {
    expect(() => parseSettingsCatalog([validCategory, validCategory])).toThrow(/duplicate field/);
    expect(() => parseSettingsCatalog([{
      ...validCategory,
      sections: [{ ...validCategory.sections[0], groups: [{
        ...validCategory.sections[0].groups[0],
        fields: [{
          ...validCategory.sections[0].groups[0].fields[0],
          visibleWhen: { kind: "field", field: "test.enabled", operator: "eq", value: { run: "alert(1)" } },
        }],
      }] }],
    }])).toThrow(/Invalid settings metadata/);
  });

  it("enforces default value and option shapes", () => {
    const field = validCategory.sections[0].groups[0].fields[0];
    expect(() => parseSettingsCatalog([{
      ...validCategory,
      sections: [{ ...validCategory.sections[0], groups: [{
        ...validCategory.sections[0].groups[0],
        fields: [{ ...field, type: "number", defaultValue: "ten" }],
      }] }],
    }])).toThrow(/must default to a number/);
    expect(() => parseSettingsCatalog([{
      ...validCategory,
      sections: [{ ...validCategory.sections[0], groups: [{
        ...validCategory.sections[0].groups[0],
        fields: [{ ...field, type: "select", defaultValue: "x" }],
      }] }],
    }])).toThrow(/requires options/);
  });
});
