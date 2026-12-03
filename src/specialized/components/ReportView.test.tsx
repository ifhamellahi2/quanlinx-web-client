import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReportTable, ReportView } from "./ReportView";

describe("reusable specialized reports", () => {
  it("renders supplied metadata and final values without recalculating them", () => {
    render(
      <ReportView
        title="Synthetic aging"
        description="Values are supplied by the caller."
        sections={[
          {
            id: "aging",
            title: "Aging buckets",
            columns: [
              { key: "bucket", label: "Bucket" },
              { key: "value", label: "Value", numeric: true },
            ],
            rows: [
              { id: "0-30", cells: { bucket: "0–30 days", value: "PKR 12,500" } },
              { id: "31-60", cells: { bucket: "31–60 days", value: "PKR 3,200" } },
            ],
            footer: <p>Supplied footer</p>,
          },
        ]}
        notes="No accounting calculation is performed here."
      />,
    );
    expect(screen.getByText("Synthetic aging")).toBeTruthy();
    expect(screen.getByText("0–30 days")).toBeTruthy();
    expect(screen.getByText("PKR 12,500")).toBeTruthy();
    expect(screen.getByText("Supplied footer")).toBeTruthy();
    expect(screen.getByText("No accounting calculation is performed here.")).toBeTruthy();
  });

  it("shows an honest empty state when a section has no values", () => {
    render(<ReportTable columns={[{ key: "label", label: "Label" }]} rows={[]} empty="No supplied rows." />);
    expect(screen.getByText("No supplied rows.")).toBeTruthy();
  });
});
