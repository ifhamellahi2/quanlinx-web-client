import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { FieldDefinition } from "./contracts";
import { FieldControl } from "./fields/FieldControl";
import { fieldRegistry, widgetRegistry } from "./registries";

const field = (options: Partial<FieldDefinition>): FieldDefinition => ({ name: "value", label: "Value", type: "char", ...options });

function NumberField() {
  const [value, setValue] = useState<unknown>(3);
  return <FieldControl field={field({ type: "integer", widget: "integer", precision: 0 })} value={value} onChange={setValue} />;
}

describe("field and widget registries", () => {
  it("resolves widgets by metadata key and keeps the legacy field registry intact", () => {
    expect(widgetRegistry.keys()).toEqual(expect.arrayContaining(["char", "many2one", "line-items", "files", "comments", "progress"]));
    expect(widgetRegistry.resolve(field({ widget: "status-bar" }))).toBeTypeOf("function");
    expect(fieldRegistry.resolve(field({ type: "money" }))).toBeTypeOf("function");
    expect(widgetRegistry.resolve(field({ widget: "hologram" }))).toBeNull();
  });

  it("shows a visible fallback and preserves the raw value for unsupported widgets", () => {
    render(<FieldControl field={field({ widget: "hologram" })} value="Raw value preserved" />);
    expect(screen.getByText(/Unsupported field or widget: hologram/)).toBeInTheDocument();
    expect(screen.getByText(/Raw value preserved/)).toBeInTheDocument();
  });

  it("renders a standard widget through metadata rather than a dedicated renderer", async () => {
    const user = userEvent.setup();
    render(<NumberField />);
    const input = screen.getByRole("spinbutton", { name: "Value" });
    expect(input).toHaveValue(3);
    await user.clear(input);
    await user.type(input, "7");
    expect(input).toHaveValue(7);
  });
});
