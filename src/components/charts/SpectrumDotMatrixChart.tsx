import { formatMoney } from "../../engine/format";
import type { CSSProperties } from "react";

export interface DotMatrixPoint {
  label: string;
  value: number;
}

function niceUnit(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  return (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * power;
}

/**
 * Scale for grouped dot columns. Each period may span several columns, and the
 * vertical axis represents the total of one row of columns, so the axis maximum
 * is rows × columns × unit — never just one column's height.
 */
export function computeDotScale(values: number[], columnsPerPeriod = 4) {
  const max = Math.max(...values, 0);
  const columns = Math.max(1, Math.min(columnsPerPeriod, 6));
  const unit = niceUnit(max / (14 * columns));
  const maxDots = Math.max(1, Math.ceil(max / unit));
  const rows = Math.max(1, Math.ceil(maxDots / columns));
  return { unit, columns, rows, maxDots, scaleMax: rows * columns * unit };
}

function compactMoney(value: number, currency: string) {
  return `${currency} ${compactNumber(value)}`;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat("en-PK", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Spectrum dot-matrix chart. One dot is a fixed, labelled money amount so the
 * dots encode quantities instead of a normalised decorative height. Empty
 * slots are scale placeholders, never data.
 */
export function SpectrumDotMatrixChart({
  data,
  currency = "PKR",
  label = "Revenue by period",
}: {
  data: DotMatrixPoint[];
  currency?: string;
  label?: string;
}) {
  const { unit, columns, rows, maxDots, scaleMax } = computeDotScale(data.map((point) => point.value));
  const ticks = [scaleMax, scaleMax / 2, 0];
  const summary = data
    .map((point) => `${point.label}: ${formatMoney(point.value, currency)}`)
    .join("; ");
  const rounded = data.some((point) => point.value % unit !== 0);

  return (
    <figure className="dot-chart" style={{ "--dot-rows": rows } as CSSProperties}>
      <div className="dot-chart__body">
        <div className="dot-chart__axis" aria-hidden="true">
          {ticks.map((tick) => <span key={tick}>{compactMoney(tick, currency)}</span>)}
        </div>
        <div
          className="dot-chart__plot"
          role="img"
          aria-label={`${label}. ${summary}. Scale zero to ${formatMoney(scaleMax, currency)} per column. Each dot represents approximately ${formatMoney(unit, currency)}.`}
        >
          {data.map((point) => {
            const dots = point.value > 0 ? Math.min(maxDots, Math.max(1, Math.round(point.value / unit))) : 0;
            const perColumn = Math.ceil(dots / columns);
            return (
              <div className="dot-chart__column" key={point.label} tabIndex={0}>
                <div className="dot-chart__stacks" aria-hidden="true">
                  {Array.from({ length: columns }, (_unused, column) => {
                    const filled = Math.max(0, Math.min(perColumn, dots - column * perColumn));
                    return (
                      <div className="dot-chart__stack" key={column}>
                        {Array.from({ length: rows }, (_, index) => (
                          <span
                            className={`dot-chart__dot${index >= rows - filled ? " is-filled" : ""}`}
                            key={index}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
                <span className="dot-chart__tooltip" aria-hidden="true">
                  {point.label} · {formatMoney(point.value, currency)}
                </span>
                <span className="dot-chart__label">{point.label}</span>
                <span className="dot-chart__value">{compactNumber(point.value)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="dot-chart__caption">
        <span>Each dot ≈ {formatMoney(unit, currency)}</span>
        {rounded && <span>Column totals are rounded for display; exact values appear on hover and in the chart summary.</span>}
      </figcaption>
    </figure>
  );
}
