import { useMemo, useState } from "react";
import type { EngineRecord, GraphViewDefinition, ModelDefinition } from "../contracts";
import { formatFieldValue } from "../format";
import "../engine.css";

const seriesColors = ["#6E9B80", "#7098C5", "#8D73C2", "#C99556", "#C88C95"];

interface GraphPoint {
  label: string;
  value: number;
  records: EngineRecord[];
}

function aggregate(records: EngineRecord[], view: GraphViewDefinition): GraphPoint[] {
  const grouped = new Map<string, EngineRecord[]>();
  for (const record of records) {
    const raw = record.values[view.dimension];
    const label = raw === null || raw === undefined || raw === "" ? "Unassigned" : String(raw);
    grouped.set(label, [...(grouped.get(label) ?? []), record]);
  }
  return [...grouped.entries()].map(([label, entries]) => {
    const values = entries.map((record) => record.values[view.measure]).filter((value): value is number => typeof value === "number");
    let value = 0;
    if (view.aggregation === "count") value = entries.length;
    else if (values.length && view.aggregation === "sum") value = values.reduce((sum, item) => sum + item, 0);
    else if (values.length && view.aggregation === "average") value = values.reduce((sum, item) => sum + item, 0) / values.length;
    else if (values.length && view.aggregation === "min") value = Math.min(...values);
    else if (values.length && view.aggregation === "max") value = Math.max(...values);
    return { label, value, records: entries };
  }).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export function UniversalGraphView({
  model,
  view,
  records,
  onDrilldown,
}: {
  model: ModelDefinition;
  view: GraphViewDefinition;
  records: EngineRecord[];
  onDrilldown: (records: EngineRecord[]) => void;
}) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const dimension = model.fields.find((field) => field.name === view.dimension);
  const measure = model.fields.find((field) => field.name === view.measure);
  const isDateDimension = dimension?.type === "date" || dimension?.type === "datetime";
  const filteredRecords = useMemo(() => records.filter((record) => {
    if (!isDateDimension) return true;
    const value = String(record.values[view.dimension] ?? "").slice(0, 10);
    return (!fromDate || value >= fromDate) && (!toDate || value <= toDate);
  }), [records, view.dimension, fromDate, toDate, isDateDimension]);
  const points = useMemo(() => aggregate(filteredRecords, view), [filteredRecords, view]);
  const maxValue = Math.max(1, ...points.map((point) => point.value));
  const chartWidth = Math.max(620, points.length * 82);
  const chartHeight = 270;
  const plot = { left: 44, right: chartWidth - 16, top: 20, bottom: chartHeight - 42 };
  const x = (index: number) => points.length <= 1 ? (plot.left + plot.right) / 2 : plot.left + index * (plot.right - plot.left) / (points.length - 1);
  const y = (value: number) => plot.bottom - value / maxValue * (plot.bottom - plot.top);
  const polyline = points.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");
  const fieldForMeasure = view.aggregation === "count"
    ? { name: "count", label: "Records", type: "integer" as const }
    : measure ?? { name: view.measure, label: view.measure, type: "float" as const };

  function drill(point: GraphPoint) {
    onDrilldown(point.records);
  }

  return (
    <section className="engine-graph" aria-label={`${view.label} chart`}>
      <header className="engine-view-toolbar">
        <div><h2>{view.label}</h2><p>{view.aggregation} of {measure?.label ?? "records"} by {dimension?.label ?? view.dimension}</p></div>
        {isDateDimension && (
          <div className="engine-graph__date-range">
            <label>From <input aria-label="From date" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label>To <input aria-label="To date" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
          </div>
        )}
      </header>
      {points.length ? (
        <div className="engine-graph__surface">
          <div className="engine-graph__chart-scroll">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-labelledby={`graph-title-${view.id}`} className={`engine-graph__svg engine-graph__svg--${view.chart}`}>
              <title id={`graph-title-${view.id}`}>{view.label}: {points.length} groups, maximum {formatFieldValue(fieldForMeasure, maxValue)}</title>
              <line x1={plot.left} y1={plot.bottom} x2={plot.right} y2={plot.bottom} stroke="#E7E4DE" />
              {view.chart === "bar" && points.map((point, index) => {
                const width = Math.max(18, (plot.right - plot.left) / Math.max(points.length, 1) * .58);
                const barX = plot.left + index * ((plot.right - plot.left) / points.length) + ((plot.right - plot.left) / points.length - width) / 2;
                const barY = y(point.value);
                return <g key={point.label} onClick={() => drill(point)} className="engine-graph__mark"><title>{point.label}: {formatFieldValue(fieldForMeasure, point.value)}</title><rect x={barX} y={barY} width={width} height={plot.bottom - barY} rx="3" fill={seriesColors[index % seriesColors.length]} /><text x={barX + width / 2} y={plot.bottom + 18} textAnchor="middle">{point.label}</text></g>;
              })}
              {(view.chart === "line" || view.chart === "area") && (
                <>
                  {view.chart === "area" && <polygon points={`${x(0)},${plot.bottom} ${polyline} ${x(points.length - 1)},${plot.bottom}`} fill="#E5EEE5" />}
                  <polyline points={polyline} fill="none" stroke="#6E9B80" strokeWidth="2" />
                  {points.map((point, index) => <g key={point.label} onClick={() => drill(point)} className="engine-graph__mark"><title>{point.label}: {formatFieldValue(fieldForMeasure, point.value)}</title><circle cx={x(index)} cy={y(point.value)} r="5" fill="#6E9B80" /><text x={x(index)} y={plot.bottom + 18} textAnchor="middle">{point.label}</text></g>)}
                </>
              )}
              {view.chart === "dots" && points.map((point, index) => {
                const dotCount = Math.max(1, Math.min(20, Math.round(point.value / maxValue * 20)));
                const baseX = plot.left + index * ((plot.right - plot.left) / points.length) + 10;
                return <g key={point.label} onClick={() => drill(point)} className="engine-graph__mark"><title>{point.label}: {formatFieldValue(fieldForMeasure, point.value)}</title>{Array.from({ length: dotCount }, (_, dot) => <circle key={dot} cx={baseX + dot % 5 * 9} cy={plot.bottom - Math.floor(dot / 5) * 9} r="3" fill={seriesColors[index % seriesColors.length]} />)}<text x={baseX + 18} y={plot.bottom + 18} textAnchor="middle">{point.label}</text></g>;
              })}
              {view.chart === "donut" && (() => {
                const total = points.reduce((sum, point) => sum + Math.max(point.value, 0), 0);
                const circumference = 2 * Math.PI * 72;
                let offset = 0;
                return <g transform="rotate(-90 180 140)">{points.map((point, index) => {
                  const length = total ? Math.max(point.value, 0) / total * circumference : 0;
                  const circle = <circle key={point.label} className="engine-graph__mark" cx="180" cy="140" r="72" fill="none" stroke={seriesColors[index % seriesColors.length]} strokeWidth="28" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset}><title>{point.label}: {formatFieldValue(fieldForMeasure, point.value)}</title></circle>;
                  offset += length;
                  return circle;
                })}</g>;
              })()}
            </svg>
          </div>
          {view.chart === "donut" && <ul className="engine-graph__legend">{points.map((point, index) => <li key={point.label}><span style={{ backgroundColor: seriesColors[index % seriesColors.length] }} />{point.label}: {formatFieldValue(fieldForMeasure, point.value)}</li>)}</ul>}
          <table className="engine-graph__data">
            <caption>Chart data; activate a group to view its records</caption>
            <thead><tr><th>{dimension?.label ?? view.dimension}</th><th>{measure?.label ?? view.measure}</th><th>Records</th></tr></thead>
            <tbody>{points.map((point) => <tr key={point.label}><th scope="row">{point.label}</th><td>{formatFieldValue(fieldForMeasure, point.value)}</td><td><button type="button" className="button button--ghost" onClick={() => drill(point)}>{point.records.length} records</button></td></tr>)}</tbody>
          </table>
        </div>
      ) : <p className="engine-view-empty">No data is available for this range.</p>}
    </section>
  );
}
