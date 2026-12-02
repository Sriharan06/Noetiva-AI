"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  OHLCVBar,
  StockAnalysisPayload,
  fetchStockHistory,
} from "@/services/api";

type RangeApiKey = "1M" | "6M" | "1Y" | "3Y" | "5Y" | "10Y" | "MAX";
type ChartMetricMode =
  | "price"
  | "pe"
  | "salesMargin"
  | "evEbitda"
  | "priceToBook"
  | "mcapToSales";

interface ChartPoint {
  date: string;
  lineValue: number | null;
  barValue: number | null;
  rawBarValue: number | null;
}

const RANGES: Array<{ key: RangeApiKey; label: string }> = [
  { key: "1M", label: "1M" },
  { key: "6M", label: "6M" },
  { key: "1Y", label: "1Yr" },
  { key: "3Y", label: "3Yr" },
  { key: "5Y", label: "5Yr" },
  { key: "10Y", label: "10Yr" },
  { key: "MAX", label: "Max" },
];

const MORE_METRICS: Array<{ key: ChartMetricMode; label: string }> = [
  { key: "salesMargin", label: "Sales & Margin" },
  { key: "evEbitda", label: "EV / EBITDA" },
  { key: "priceToBook", label: "Price to Book" },
  { key: "mcapToSales", label: "Market Cap / Sales" },
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatAxisDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length >= 2) {
    const month = MONTHS[Number(parts[1]) - 1] ?? parts[1];
    return `${month} ${parts[0]}`;
  }
  return dateStr;
}

function parseNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const num = Number(val.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function calcMedian(values: number[]): number | null {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  const med =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  return Number(med.toFixed(1));
}

function formatCompact(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1e7) return `${(val / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${(val / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${(val / 1e3).toFixed(0)}K`;
  if (abs >= 100) return val.toFixed(0);
  return Number(val.toFixed(1)).toString();
}

export function PriceChart({
  symbol,
  initialBars,
  analysis,
}: {
  symbol: string;
  initialBars: OHLCVBar[];
  analysis?: StockAnalysisPayload;
}) {
  const [bars, setBars] = useState<OHLCVBar[]>(initialBars);
  const [activeRange, setActiveRange] = useState<RangeApiKey>("1Y");
  const [metricMode, setMetricMode] = useState<ChartMetricMode>("price");
  const [moreOpen, setMoreOpen] = useState(false);
  const [showLine, setShowLine] = useState(true);
  const [showMedian, setShowMedian] = useState(true);
  const [showBars, setShowBars] = useState(true);
  const [partial, setPartial] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  async function handleRangeChange(range: RangeApiKey) {
    setActiveRange(range);
    setLoading(true);
    try {
      const res = await fetchStockHistory(symbol, range);
      setBars(res.bars);
      setPartial(res.partial_history);
      setHoverIdx(null);
    } finally {
      setLoading(false);
    }
  }

  const metricByKey = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const m of analysis?.fundamentals.metrics ?? []) {
      map.set(m.key, m.value);
    }
    return map;
  }, [analysis]);

  const series = useMemo(() => {
    const latestPrice =
      analysis?.quote.price ??
      (bars.length ? bars[bars.length - 1].close : null);
    const marketCap = parseNumber(
      analysis?.fundamentals.overview_cards?.market_cap
    );
    const shares =
      marketCap && latestPrice && latestPrice > 0
        ? marketCap / latestPrice
        : null;
    const annual = [...(analysis?.fundamentals.annual_statements ?? [])].sort(
      (a, b) =>
        new Date(a.fiscalDateEnding || a.period_end || "").getTime() -
        new Date(b.fiscalDateEnding || b.period_end || "").getTime()
    );

    if (metricMode === "price") {
      return {
        points: bars.map((b) => ({
          date: b.date,
          lineValue: b.close,
          barValue: b.volume,
          rawBarValue: b.volume,
        })),
        lineLabel: "Price",
        barLabel: "Volume",
        leftAxisLabel: "Volume",
        rightAxisLabel: "Price (₹)",
        medianLabelPrefix: "Median Price",
        medianValue: null as number | null,
        linePrefix: "₹",
        lineSuffix: "",
        barPrefix: "",
        barSuffix: "",
      };
    }

    if (metricMode === "salesMargin") {
      const pts: ChartPoint[] = annual
        .map((row) => {
          const rev = parseNumber(row.totalRevenue || row.revenue);
          const op = parseNumber(row.operatingIncome || row.ebit);
          return {
            date: row.fiscalDateEnding || row.period_end || "",
            lineValue: rev && op ? Number(((op / rev) * 100).toFixed(1)) : null,
            barValue: rev ? Number((rev / 1e7).toFixed(0)) : null,
            rawBarValue: rev ? Number((rev / 1e7).toFixed(0)) : null,
          };
        })
        .filter((p) => p.date && (p.lineValue !== null || p.barValue !== null));

      return {
        points: pts,
        lineLabel: "OPM %",
        barLabel: "Sales (₹ Cr)",
        leftAxisLabel: "Sales (₹ Cr)",
        rightAxisLabel: "OPM %",
        medianLabelPrefix: "Median OPM",
        medianValue: calcMedian(
          pts.map((p) => p.lineValue).filter((v): v is number => v !== null)
        ),
        linePrefix: "",
        lineSuffix: "%",
        barPrefix: "₹",
        barSuffix: " Cr",
      };
    }

    const eps =
      metricByKey.get("eps") ??
      (latestPrice && metricByKey.get("pe")
        ? latestPrice / (metricByKey.get("pe") as number)
        : null);
    const bvps =
      parseNumber(analysis?.fundamentals.overview_cards?.book_value) ??
      (latestPrice && metricByKey.get("pb")
        ? latestPrice / (metricByKey.get("pb") as number)
        : null);
    const latestAnnual = annual[annual.length - 1];
    const latestRev = parseNumber(
      latestAnnual?.totalRevenue || latestAnnual?.revenue
    );
    const latestEbitda = parseNumber(
      latestAnnual?.operatingIncome || latestAnnual?.ebit
    );
    const evEbitdaNow = metricByKey.get("ev_ebitda") ?? null;

    let rawPoints: ChartPoint[] = [];
    let meta = {
      lineLabel: "PE",
      barLabel: "TTM EPS",
      leftAxisLabel: "TTM EPS",
      rightAxisLabel: "PE",
      medianLabelPrefix: "Median PE",
      linePrefix: "",
      lineSuffix: "",
      barPrefix: "₹",
      barSuffix: "",
    };

    if (metricMode === "pe" && eps && eps > 0) {
      rawPoints = bars.map((b) => ({
        date: b.date,
        lineValue: Number((b.close / eps).toFixed(1)),
        barValue: null,
        rawBarValue: Number(eps.toFixed(2)),
      }));
    } else if (metricMode === "priceToBook" && bvps && bvps > 0) {
      meta = {
        lineLabel: "Price to Book",
        barLabel: "Book Value (₹)",
        leftAxisLabel: "Book Value (₹)",
        rightAxisLabel: "P/B",
        medianLabelPrefix: "Median P/B",
        linePrefix: "",
        lineSuffix: "x",
        barPrefix: "₹",
        barSuffix: "",
      };
      rawPoints = bars.map((b) => ({
        date: b.date,
        lineValue: Number((b.close / bvps).toFixed(2)),
        barValue: null,
        rawBarValue: Number(bvps.toFixed(1)),
      }));
    } else if (
      metricMode === "evEbitda" &&
      ((evEbitdaNow && latestPrice) || (shares && latestEbitda))
    ) {
      meta = {
        lineLabel: "EV / EBITDA",
        barLabel: "EBITDA (₹ Cr)",
        leftAxisLabel: "EBITDA (₹ Cr)",
        rightAxisLabel: "EV / EBITDA",
        medianLabelPrefix: "Median EV/EBITDA",
        linePrefix: "",
        lineSuffix: "x",
        barPrefix: "₹",
        barSuffix: " Cr",
      };
      rawPoints = bars.map((b) => ({
        date: b.date,
        lineValue:
          evEbitdaNow && latestPrice
            ? Number((evEbitdaNow * (b.close / latestPrice)).toFixed(1))
            : shares && latestEbitda
            ? Number(((b.close * shares) / latestEbitda).toFixed(1))
            : null,
        barValue: null,
        rawBarValue: latestEbitda ? Number((latestEbitda / 1e7).toFixed(0)) : null,
      }));
    } else if (metricMode === "mcapToSales" && shares && latestRev && latestRev > 0) {
      meta = {
        lineLabel: "Market Cap / Sales",
        barLabel: "Sales (₹ Cr)",
        leftAxisLabel: "Sales (₹ Cr)",
        rightAxisLabel: "Mcap / Sales",
        medianLabelPrefix: "Median P/S",
        linePrefix: "",
        lineSuffix: "x",
        barPrefix: "₹",
        barSuffix: " Cr",
      };
      rawPoints = bars.map((b) => ({
        date: b.date,
        lineValue: Number(((b.close * shares) / latestRev).toFixed(2)),
        barValue: null,
        rawBarValue: Number((latestRev / 1e7).toFixed(0)),
      }));
    }

    const cols = Math.min(18, rawPoints.length);
    const barIndices = new Set<number>();
    for (let i = 0; i < cols; i++) {
      barIndices.add(Math.floor(((i + 0.5) * rawPoints.length) / Math.max(cols, 1)));
    }
    const spaced = rawPoints.map((p, idx) => ({
      ...p,
      barValue: barIndices.has(idx) ? p.rawBarValue : null,
    }));

    return {
      points: spaced,
      ...meta,
      medianValue: calcMedian(
        spaced.map((p) => p.lineValue).filter((v): v is number => v !== null)
      ),
    };
  }, [metricMode, bars, analysis, metricByKey]);

  const activeMoreOption = MORE_METRICS.find((m) => m.key === metricMode);

  const width = 920;
  const height = 300;
  const padLeft = 58;
  const padRight = 56;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const lineVals = series.points
    .map((p) => p.lineValue)
    .filter((v): v is number => v !== null);
  const barVals = series.points
    .map((p) => p.barValue)
    .filter((v): v is number => v !== null);

  const minLine = lineVals.length ? Math.min(...lineVals) * 0.94 : 0;
  const maxLine = lineVals.length ? Math.max(...lineVals) * 1.06 : 1;
  const lineSpan = maxLine - minLine || 1;

  const maxBar = barVals.length
    ? Math.max(...barVals) * (metricMode === "price" ? 3.2 : 1.15)
    : 1;

  const plotted = series.points.map((pt, idx) => {
    const x =
      padLeft +
      (series.points.length <= 1
        ? plotW / 2
        : (idx / (series.points.length - 1)) * plotW);
    const yLine =
      pt.lineValue !== null
        ? padTop + (1 - (pt.lineValue - minLine) / lineSpan) * plotH
        : null;
    const barH =
      pt.barValue !== null ? Math.max(2, (pt.barValue / maxBar) * plotH) : 0;
    return { x, yLine, barH, pt };
  });

  const polylinePoints = plotted
    .filter((p) => p.yLine !== null)
    .map((p) => `${p.x.toFixed(1)},${(p.yLine as number).toFixed(1)}`)
    .join(" ");

  const medianY =
    series.medianValue !== null
      ? padTop + (1 - (series.medianValue - minLine) / lineSpan) * plotH
      : null;

  const activePoint =
    hoverIdx !== null && plotted[hoverIdx]
      ? plotted[hoverIdx]
      : plotted[plotted.length - 1];

  const barColumnWidth =
    metricMode === "salesMargin"
      ? 42
      : metricMode === "price"
      ? Math.max(2, Math.min(6, plotW / Math.max(series.points.length, 1) - 1))
      : Math.max(12, Math.min(28, plotW / 22));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden divide-x divide-slate-200">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => handleRangeChange(r.key)}
              disabled={loading}
              className={`px-3 py-1.5 text-xs transition-colors ${
                activeRange === r.key
                  ? "bg-indigo-50 text-indigo-600 font-semibold"
                  : "bg-white text-slate-600 hover:bg-slate-50 font-medium"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div
          ref={dropdownRef}
          className="relative inline-flex items-center rounded-md border border-slate-300 bg-white divide-x divide-slate-200"
        >
          <button
            type="button"
            onClick={() => {
              setMetricMode("price");
              setMoreOpen(false);
            }}
            className={`rounded-l-md px-3.5 py-1.5 text-xs transition-colors ${
              metricMode === "price"
                ? "bg-indigo-50 text-indigo-600 font-semibold"
                : "bg-white text-slate-600 hover:bg-slate-50 font-medium"
            }`}
          >
            Price
          </button>
          <button
            type="button"
            onClick={() => {
              setMetricMode("pe");
              setMoreOpen(false);
            }}
            className={`px-3.5 py-1.5 text-xs transition-colors ${
              metricMode === "pe"
                ? "bg-indigo-50 text-indigo-600 font-semibold"
                : "bg-white text-slate-600 hover:bg-slate-50 font-medium"
            }`}
          >
            PE Ratio
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`rounded-r-md px-3.5 py-1.5 text-xs transition-colors ${
              activeMoreOption || moreOpen
                ? "bg-indigo-50 text-indigo-600 font-semibold"
                : "bg-white text-slate-600 hover:bg-slate-50 font-medium"
            }`}
          >
            {activeMoreOption ? activeMoreOption.label : "More"} ▾
          </button>

          {moreOpen && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-48 rounded-lg border border-slate-200 bg-white py-1.5 shadow-lg">
              {MORE_METRICS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setMetricMode(opt.key);
                    setMoreOpen(false);
                    setHoverIdx(null);
                  }}
                  className={`block w-full px-4 py-2 text-left text-xs transition-colors ${
                    metricMode === opt.key
                      ? "bg-indigo-50 text-indigo-700 font-semibold"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hover Readout Strip */}
      {activePoint && series.points.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <span>
            Date:{" "}
            <strong className="text-slate-900">{activePoint.pt.date}</strong>
          </span>
          {showLine && activePoint.pt.lineValue !== null && (
            <span>
              {series.lineLabel}:{" "}
              <strong className="text-indigo-700 tabular-nums">
                {series.linePrefix}
                {activePoint.pt.lineValue}
                {series.lineSuffix}
              </strong>
            </span>
          )}
          {showBars && activePoint.pt.rawBarValue !== null && (
            <span>
              {series.barLabel}:{" "}
              <strong className="text-slate-900 tabular-nums">
                {series.barPrefix}
                {activePoint.pt.rawBarValue.toLocaleString("en-IN")}
                {series.barSuffix}
              </strong>
            </span>
          )}
          {partial && (
            <span className="text-amber-700">
              (maximum available period shown)
            </span>
          )}
        </div>
      )}

      {/* Dual-Axis Chart */}
      <div className="mt-3 w-full">
        {!series.points.length ? (
          <div className="flex h-72 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
            Data unavailable for {series.lineLabel} on {symbol}.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-80 w-full"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {/* Horizontal grid lines & Y axis ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + t * plotH;
              const rightVal = maxLine - t * lineSpan;
              const leftVal = maxBar * (1 - t);
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="#64748B"
                  >
                    {formatCompact(leftVal)}
                  </text>
                  <text
                    x={width - padRight + 8}
                    y={y + 4}
                    textAnchor="start"
                    fontSize={10}
                    fill="#64748B"
                  >
                    {formatCompact(rightVal)}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={14}
              y={padTop + plotH / 2}
              transform={`rotate(-90 14 ${padTop + plotH / 2})`}
              textAnchor="middle"
              fontSize={10}
              fill="#64748B"
            >
              {series.leftAxisLabel}
            </text>
            <text
              x={width - 10}
              y={padTop + plotH / 2}
              transform={`rotate(90 ${width - 10} ${padTop + plotH / 2})`}
              textAnchor="middle"
              fontSize={10}
              fill="#64748B"
            >
              {series.rightAxisLabel}
            </text>

            {/* Periwinkle Bars */}
            {showBars &&
              plotted.map(
                (p, idx) =>
                  p.barH > 0 && (
                    <rect
                      key={`bar-${idx}`}
                      x={p.x - barColumnWidth / 2}
                      y={padTop + plotH - p.barH}
                      width={barColumnWidth}
                      height={p.barH}
                      rx={2}
                      fill="#C3D0FA"
                    />
                  )
              )}

            {/* Dashed Median Reference Line */}
            {showMedian && medianY !== null && (
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={medianY}
                y2={medianY}
                stroke="#94A3B8"
                strokeWidth={1.2}
                strokeDasharray="4 4"
              />
            )}

            {/* Primary Indigo Line */}
            {showLine && polylinePoints && (
              <polyline
                fill="none"
                stroke="#6366F1"
                strokeWidth={1.9}
                points={polylinePoints}
              />
            )}

            {/* X-Axis Labels */}
            {plotted
              .filter((_, i) => {
                const step = Math.max(1, Math.floor(plotted.length / 6));
                return i % step === 0 || i === plotted.length - 1;
              })
              .map((p, idx) => (
                <text
                  key={`x-${idx}`}
                  x={p.x}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#64748B"
                >
                  {formatAxisDate(p.pt.date)}
                </text>
              ))}

            {/* Hover hit zones */}
            {plotted.map((p, idx) => (
              <rect
                key={`hit-${idx}`}
                x={p.x - plotW / Math.max(plotted.length * 2, 2)}
                y={padTop}
                width={Math.max(plotW / Math.max(plotted.length, 1), 4)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            ))}

            {showLine && activePoint && activePoint.yLine !== null && (
              <circle
                cx={activePoint.x}
                cy={activePoint.yLine}
                r={4}
                fill="#4F46E5"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            )}
          </svg>
        )}
      </div>

      {/* Bottom Centered Interactive Checkbox Legend */}
      {series.points.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLine}
              onChange={(e) => setShowLine(e.target.checked)}
              className="accent-indigo-600 h-3.5 w-3.5 rounded"
            />
            <span>{series.lineLabel}</span>
          </label>
          {series.medianValue !== null && (
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showMedian}
                onChange={(e) => setShowMedian(e.target.checked)}
                className="accent-slate-500 h-3.5 w-3.5 rounded"
              />
              <span>
                {series.medianLabelPrefix} = {series.medianValue.toFixed(1)}
                {series.lineSuffix}
              </span>
            </label>
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showBars}
              onChange={(e) => setShowBars(e.target.checked)}
              className="accent-indigo-400 h-3.5 w-3.5 rounded"
            />
            <span>{series.barLabel}</span>
          </label>
        </div>
      )}
    </section>
  );
}
