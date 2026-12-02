import { formatMoney } from "../../engine/format";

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

function compactMoney(value: number, currency: string) {
  return `${currency} ${new Intl.NumberFormat("en-PK", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value)}`;
}

/**
 * Spectrum dot-matrix chart. One dot is a fixed, labelled money amount so the
 * dots encode quantities instead of a normalised decorative height.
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
  const max = Math.max(...data.map((point) => point.value), 0);
  const unit = niceUnit(max / 16);
  const maxDots = Math.max(1, Math.ceil(max / unit));
  const scaleMax = maxDots * unit;
  const summary = data
    .map((point) => `${point.label}: ${formatMoney(point.value, currency)}`)
    .join("; ");
  const rounded = data.some((point) => point.value % unit !== 0);

  return (
    <figure className="dot-chart">
      <div className="dot-chart__scale" aria-hidden="true">
        <span>{compactMoney(scaleMax, currency)}</span>
        <span className="dot-chart__scale-rule" />
        <span>0</span>
      </div>
      <div
        className="dot-chart__plot"
        role="img"
        aria-label={`${label}. ${summary}. Scale zero to ${formatMoney(scaleMax, currency)}. Each dot represents approximately ${formatMoney(unit, currency)}.`}
      >
        {data.map((point) => {
          const dots = point.value > 0 ? Math.max(1, Math.round(point.value / unit)) : 0;
          return (
            <div
              className="dot-chart__column"
              key={point.label}
              title={`${point.label}: ${formatMoney(point.value, currency)}`}
            >
              <div
                className="dot-chart__stack"
                aria-hidden="true"
                style={{ height: `${maxDots * 8 + (maxDots - 1) * 4}px` }}
              >
                {Array.from({ length: dots }, (_, index) => (
                  <span className="dot-chart__dot" key={index} />
                ))}
              </div>
              <span className="dot-chart__label">{point.label}</span>
              <span className="dot-chart__value">{compactMoney(point.value, currency)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="dot-chart__caption">
        <span>Each dot ≈ {formatMoney(unit, currency)}</span>
        {rounded && <span>Dot counts are rounded to the nearest unit; exact values sit below each column and in the chart summary.</span>}
      </figcaption>
    </figure>
  );
}
