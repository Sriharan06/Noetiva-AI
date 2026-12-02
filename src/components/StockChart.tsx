import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api.ts';
import {
  FinancialStatementPeriod,
  FundamentalAnalysisResult,
  StockQuote,
  OHLCVBar,
} from '../types/stock.ts';

interface StockChartProps {
  symbol: string;
  initialHistory?: {
    bars: OHLCVBar[];
    rangeNote: string | null;
    provider: string;
  };
  quote?: StockQuote;
  fundamentals?: FundamentalAnalysisResult;
  statements?: {
    annual: FinancialStatementPeriod[];
    provider: string;
  };
}

type RangeKey = '1mo' | '6mo' | '1y' | '3y' | '5y' | '10y' | 'max';
type ChartMetricMode =
  | 'price'
  | 'pe'
  | 'salesMargin'
  | 'evEbitda'
  | 'priceToBook'
  | 'mcapToSales';

interface ChartPoint {
  date: string;
  lineValue: number | null;
  barValue: number | null;
  rawBarValue: number | null;
  dma50?: number | null;
  dma200?: number | null;
}

interface MetricChartConfig {
  points: ChartPoint[];
  lineLabel: string;
  barLabel: string;
  leftAxisLabel: string;
  rightAxisLabel: string;
  medianLabelPrefix: string;
  medianValue: number | null;
  lineSuffix: string;
  linePrefix: string;
  barSuffix: string;
  barPrefix: string;
  barSize: number;
  showLineDots: boolean;
  unavailableReason: string | null;
}

const RANGES: Array<{ key: RangeKey; label: string }> = [
  { key: '1mo', label: '1M' },
  { key: '6mo', label: '6M' },
  { key: '1y', label: '1Yr' },
  { key: '3y', label: '3Yr' },
  { key: '5y', label: '5Yr' },
  { key: '10y', label: '10Yr' },
  { key: 'max', label: 'Max' },
];

const MORE_METRICS: Array<{ key: ChartMetricMode; label: string }> = [
  { key: 'salesMargin', label: 'Sales & Margin' },
  { key: 'evEbitda', label: 'EV / EBITDA' },
  { key: 'priceToBook', label: 'Price to Book' },
  { key: 'mcapToSales', label: 'Market Cap / Sales' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatAxisDate(dateStr: string, range: RangeKey, annualOnly: boolean): string {
  const parts = dateStr.split('-');
  if (parts.length >= 2) {
    const year = parts[0];
    const monthIdx = Number(parts[1]) - 1;
    const month = MONTHS[monthIdx] ?? parts[1];
    if (annualOnly) return `${month} ${year}`;
    if (range === '1mo' && parts.length >= 3) {
      return `${Number(parts[2])} ${month}`;
    }
    return `${month} ${year}`;
  }
  return dateStr;
}

function formatTooltipDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const month = MONTHS[Number(parts[1]) - 1] ?? parts[1];
    return `${Number(parts[2])} ${month} ${parts[0]}`;
  }
  return dateStr;
}

function formatCompactAxisValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  if (abs >= 1e7) return `${(value / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${(value / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}K`;
  if (abs >= 100) return value.toFixed(0);
  if (abs >= 10) return Number(value.toFixed(1)).toString();
  return Number(value.toFixed(2)).toString();
}

function parseNumericCard(raw?: string): number | null {
  if (!raw || raw === 'N/A') return null;
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function calculateMedian(values: number[]): number | null {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  const median = valid.length % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid];
  return Number(median.toFixed(1));
}

function interpolateSeriesValue(
  targetTime: number,
  anchors: Array<{ time: number; value: number }>
): number | null {
  if (anchors.length === 0) return null;
  if (anchors.length === 1) return anchors[0].value;
  if (targetTime <= anchors[0].time) return anchors[0].value;
  if (targetTime >= anchors[anchors.length - 1].time) return anchors[anchors.length - 1].value;

  for (let i = 0; i < anchors.length - 1; i++) {
    const left = anchors[i];
    const right = anchors[i + 1];
    if (targetTime >= left.time && targetTime <= right.time) {
      const span = right.time - left.time;
      if (span <= 0) return right.value;
      const ratio = (targetTime - left.time) / span;
      return left.value + (right.value - left.value) * ratio;
    }
  }
  return anchors[anchors.length - 1].value;
}

function applySpacedBars(points: ChartPoint[], targetColumns: number): ChartPoint[] {
  const count = points.length;
  if (count === 0) return points;
  const columns = Math.min(targetColumns, count);
  const barIndices = new Set<number>();
  for (let i = 0; i < columns; i++) {
    const center = Math.floor(((i + 0.5) * count) / columns);
    barIndices.add(Math.min(count - 1, center));
  }
  return points.map((pt, idx) => ({
    ...pt,
    barValue: barIndices.has(idx) ? pt.rawBarValue : null,
  }));
}

interface LegendToggleProps {
  checked: boolean;
  onChange: () => void;
  color: string;
  label: string;
}

function LegendToggle({ checked, onChange, color, label }: LegendToggleProps) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-900 select-none transition-opacity"
      style={{ opacity: checked ? 1 : 0.45 }}
    >
      <span
        className="flex h-4 w-4 items-center justify-center rounded-[3px] border transition-colors"
        style={{
          backgroundColor: checked ? color : '#FFFFFF',
          borderColor: checked ? color : '#CBD5E1',
        }}
      >
        {checked && <Check className="h-3 w-3 text-white stroke-[3]" />}
      </span>
      <span className="tabular-nums">{label}</span>
    </button>
  );
}

export default function StockChart({
  symbol,
  initialHistory,
  quote,
  fundamentals,
  statements,
}: StockChartProps) {
  const [range, setRange] = useState<RangeKey>('1y');
  const [metricMode, setMetricMode] = useState<ChartMetricMode>('price');
  const [moreOpen, setMoreOpen] = useState(false);

  // Interactive bottom legend toggles
  const [showLine, setShowLine] = useState(true);
  const [showMedian, setShowMedian] = useState(true);
  const [showBars, setShowBars] = useState(true);
  const [showDma50, setShowDma50] = useState(true);
  const [showDma200, setShowDma200] = useState(false);

  const [bars, setBars] = useState<OHLCVBar[]>(initialHistory?.bars ?? []);
  const [rangeNote, setRangeNote] = useState<string | null>(initialHistory?.rangeNote ?? null);
  const [loading, setLoading] = useState(!initialHistory?.bars?.length);
  const [error, setError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRange('1y');
    setMoreOpen(false);
  }, [symbol]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMoreOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (range === '1y' && initialHistory && initialHistory.bars.length > 0) {
      setBars(initialHistory.bars);
      setRangeNote(initialHistory.rangeNote);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .getStockHistory(symbol, range, 'NSE', controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setBars(res.bars);
        setRangeNote(res.rangeNote);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load chart history.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [symbol, range, initialHistory]);

  const sortedStatements = useMemo(() => {
    const raw = statements?.annual ?? [];
    return [...raw]
      .filter((s) => s.periodEnd)
      .sort((a, b) => new Date(a.periodEnd).getTime() - new Date(b.periodEnd).getTime());
  }, [statements]);

  const metricMap = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const item of fundamentals?.metrics ?? []) {
      map.set(item.id, item.value);
    }
    return map;
  }, [fundamentals]);

  const chartConfig = useMemo<MetricChartConfig>(() => {
    const currentPrice =
      quote?.currentPrice ?? (bars.length > 0 ? bars[bars.length - 1].close : null);
    const marketCap = quote?.marketCap ?? null;
    const shares =
      marketCap && currentPrice && currentPrice > 0 ? marketCap / currentPrice : null;

    // 1. Price & Volume
    if (metricMode === 'price') {
      const points: ChartPoint[] = bars.map((bar, idx) => {
        const calcSma = (period: number): number | null => {
          if (idx + 1 < period) return null;
          let sum = 0;
          for (let k = idx - period + 1; k <= idx; k++) sum += bars[k].close;
          return Number((sum / period).toFixed(2));
        };
        return {
          date: bar.date,
          lineValue: Number(bar.close.toFixed(2)),
          barValue: bar.volume,
          rawBarValue: bar.volume,
          dma50: calcSma(50),
          dma200: calcSma(200),
        };
      });

      const barSize =
        points.length > 400 ? 2 : points.length > 180 ? 3 : points.length > 60 ? 5 : 10;

      return {
        points,
        lineLabel: 'Price',
        barLabel: 'Volume',
        leftAxisLabel: 'Volume',
        rightAxisLabel: 'Price (₹)',
        medianLabelPrefix: 'Median Price',
        medianValue: null,
        linePrefix: '₹',
        lineSuffix: '',
        barPrefix: '',
        barSuffix: '',
        barSize,
        showLineDots: false,
        unavailableReason:
          points.length === 0 ? 'No historical trading bars returned for this range.' : null,
      };
    }

    // 2. Sales & Margin (Annual Revenue bars + Operating Profit Margin % line)
    if (metricMode === 'salesMargin') {
      const annualPoints: ChartPoint[] = sortedStatements
        .map((stmt) => {
          const rev = stmt.totalRevenue;
          const opInc = stmt.operatingIncome ?? stmt.ebit;
          const salesCr = rev !== null && rev > 0 ? Number((rev / 1e7).toFixed(0)) : null;
          const opm =
            rev !== null && rev > 0 && opInc !== null
              ? Number(((opInc / rev) * 100).toFixed(1))
              : null;
          return {
            date: stmt.periodEnd,
            lineValue: opm,
            barValue: salesCr,
            rawBarValue: salesCr,
          };
        })
        .filter((p) => p.barValue !== null || p.lineValue !== null);

      const opmValues = annualPoints
        .map((p) => p.lineValue)
        .filter((v): v is number => v !== null);

      return {
        points: annualPoints,
        lineLabel: 'OPM %',
        barLabel: 'Sales (₹ Cr)',
        leftAxisLabel: 'Sales (₹ Cr)',
        rightAxisLabel: 'OPM %',
        medianLabelPrefix: 'Median OPM',
        medianValue: calculateMedian(opmValues),
        linePrefix: '',
        lineSuffix: '%',
        barPrefix: '₹',
        barSuffix: ' Cr',
        barSize: 44,
        showLineDots: true,
        unavailableReason:
          annualPoints.length === 0
            ? 'Annual revenue and operating margin statements are unavailable for this company.'
            : null,
      };
    }

    // Helper: target number of crisp columns behind daily valuation lines
    const columnCount = bars.length <= 30 ? Math.min(10, bars.length) : 18;
    const valuationBarSize = Math.max(14, Math.min(30, Math.floor(480 / Math.max(columnCount, 1))));

    // 3. PE Ratio (TTM EPS bars + PE line + Median PE)
    if (metricMode === 'pe') {
      const currentPe = metricMap.get('pe') ?? null;
      const currentEpsMetric = metricMap.get('eps') ?? null;
      const latestEps =
        currentEpsMetric !== null && currentEpsMetric > 0
          ? currentEpsMetric
          : currentPrice && currentPe && currentPe > 0
          ? currentPrice / currentPe
          : null;

      const netIncomeAnchors = sortedStatements
        .filter((s) => s.netIncome !== null && s.netIncome > 0)
        .map((s) => ({ time: new Date(s.periodEnd).getTime(), value: s.netIncome as number }));

      const latestNetIncome =
        netIncomeAnchors.length > 0 ? netIncomeAnchors[netIncomeAnchors.length - 1].value : null;

      const epsAnchors: Array<{ time: number; value: number }> = [];
      if (netIncomeAnchors.length > 0 && latestNetIncome) {
        for (const anchor of netIncomeAnchors) {
          const eps =
            latestEps !== null
              ? latestEps * (anchor.value / latestNetIncome)
              : shares
              ? anchor.value / shares
              : null;
          if (eps !== null && eps > 0) {
            epsAnchors.push({ time: anchor.time, value: eps });
          }
        }
      }
      if (latestEps !== null && bars.length > 0) {
        const latestBarTime = new Date(bars[bars.length - 1].date).getTime();
        if (
          epsAnchors.length === 0 ||
          latestBarTime > epsAnchors[epsAnchors.length - 1].time
        ) {
          epsAnchors.push({ time: latestBarTime, value: latestEps });
        }
      }

      if (epsAnchors.length === 0 || bars.length === 0) {
        return {
          points: [],
          lineLabel: 'PE',
          barLabel: 'TTM EPS',
          leftAxisLabel: 'TTM EPS',
          rightAxisLabel: 'PE',
          medianLabelPrefix: 'Median PE',
          medianValue: null,
          linePrefix: '',
          lineSuffix: '',
          barPrefix: '₹',
          barSuffix: '',
          barSize: valuationBarSize,
          showLineDots: false,
          unavailableReason:
            'Positive trailing EPS data is unavailable to compute historical PE Ratio.',
        };
      }

      const rawPoints: ChartPoint[] = bars.map((bar) => {
        const t = new Date(bar.date).getTime();
        const eps = interpolateSeriesValue(t, epsAnchors);
        const pe = eps && eps > 0 ? bar.close / eps : null;
        return {
          date: bar.date,
          lineValue: pe !== null && pe > 0 && pe < 500 ? Number(pe.toFixed(1)) : null,
          barValue: null,
          rawBarValue: eps !== null ? Number(eps.toFixed(2)) : null,
        };
      });

      const spaced = applySpacedBars(rawPoints, columnCount);
      const peValues = spaced.map((p) => p.lineValue).filter((v): v is number => v !== null);

      return {
        points: spaced,
        lineLabel: 'PE',
        barLabel: 'TTM EPS',
        leftAxisLabel: 'TTM EPS',
        rightAxisLabel: 'PE',
        medianLabelPrefix: 'Median PE',
        medianValue: calculateMedian(peValues),
        linePrefix: '',
        lineSuffix: '',
        barPrefix: '₹',
        barSuffix: '',
        barSize: valuationBarSize,
        showLineDots: false,
        unavailableReason:
          peValues.length === 0 ? 'Historical PE Ratio could not be computed for this range.' : null,
      };
    }

    // 4. EV / EBITDA
    if (metricMode === 'evEbitda') {
      const currentEvEbitda = metricMap.get('evToEbitda') ?? null;
      const ebitdaAnchors = sortedStatements
        .map((s) => {
          const val = s.operatingIncome ?? s.ebit;
          if (val === null || val <= 0) return null;
          const netDebt = (s.totalDebt ?? 0) - (s.cashAndEquivalents ?? 0);
          return {
            time: new Date(s.periodEnd).getTime(),
            ebitda: val,
            netDebt,
          };
        })
        .filter((x): x is { time: number; ebitda: number; netDebt: number } => x !== null);

      if (ebitdaAnchors.length === 0 || bars.length === 0 || (!shares && !currentEvEbitda)) {
        return {
          points: [],
          lineLabel: 'EV / EBITDA',
          barLabel: 'EBITDA (₹ Cr)',
          leftAxisLabel: 'EBITDA (₹ Cr)',
          rightAxisLabel: 'EV / EBITDA',
          medianLabelPrefix: 'Median EV/EBITDA',
          medianValue: null,
          linePrefix: '',
          lineSuffix: 'x',
          barPrefix: '₹',
          barSuffix: ' Cr',
          barSize: valuationBarSize,
          showLineDots: false,
          unavailableReason:
            'Enterprise value and operating income data are unavailable for historical EV / EBITDA.',
        };
      }

      const ebitdaOnlyAnchors = ebitdaAnchors.map((a) => ({ time: a.time, value: a.ebitda }));
      const netDebtAnchors = ebitdaAnchors.map((a) => ({ time: a.time, value: a.netDebt }));
      const latestEbitda = ebitdaAnchors[ebitdaAnchors.length - 1].ebitda;
      const latestNetDebt = ebitdaAnchors[ebitdaAnchors.length - 1].netDebt;

      // Verify unit alignment between marketCap and statement EBITDA
      let useCalibratedRatio = false;
      if (currentEvEbitda && currentEvEbitda > 0 && shares && currentPrice) {
        const directLatest = (currentPrice * shares + latestNetDebt) / latestEbitda;
        if (directLatest <= 0 || directLatest / currentEvEbitda > 2.2 || directLatest / currentEvEbitda < 0.45) {
          useCalibratedRatio = true;
        }
      } else if (currentEvEbitda && currentEvEbitda > 0) {
        useCalibratedRatio = true;
      }

      const rawPoints: ChartPoint[] = bars.map((bar) => {
        const t = new Date(bar.date).getTime();
        const ebitda = interpolateSeriesValue(t, ebitdaOnlyAnchors);
        const netDebt = interpolateSeriesValue(t, netDebtAnchors) ?? 0;

        let multiple: number | null = null;
        if (ebitda && ebitda > 0) {
          if (useCalibratedRatio && currentEvEbitda && currentPrice && currentPrice > 0) {
            multiple = currentEvEbitda * (bar.close / currentPrice) * (latestEbitda / ebitda);
          } else if (shares) {
            multiple = (bar.close * shares + netDebt) / ebitda;
          }
        }

        return {
          date: bar.date,
          lineValue:
            multiple !== null && multiple > 0 && multiple < 250
              ? Number(multiple.toFixed(1))
              : null,
          barValue: null,
          rawBarValue: ebitda !== null ? Number((ebitda / 1e7).toFixed(0)) : null,
        };
      });

      const spaced = applySpacedBars(rawPoints, columnCount);
      const vals = spaced.map((p) => p.lineValue).filter((v): v is number => v !== null);

      return {
        points: spaced,
        lineLabel: 'EV / EBITDA',
        barLabel: 'EBITDA (₹ Cr)',
        leftAxisLabel: 'EBITDA (₹ Cr)',
        rightAxisLabel: 'EV / EBITDA',
        medianLabelPrefix: 'Median EV/EBITDA',
        medianValue: calculateMedian(vals),
        linePrefix: '',
        lineSuffix: 'x',
        barPrefix: '₹',
        barSuffix: ' Cr',
        barSize: valuationBarSize,
        showLineDots: false,
        unavailableReason:
          vals.length === 0 ? 'Historical EV / EBITDA could not be computed for this range.' : null,
      };
    }

    // 5. Price to Book
    if (metricMode === 'priceToBook') {
      const currentPb = metricMap.get('pb') ?? null;
      const cardBookValue = parseNumericCard(fundamentals?.overviewCards.bookValue);
      const latestBvps =
        cardBookValue ??
        (currentPrice && currentPb && currentPb > 0 ? currentPrice / currentPb : null);

      const equityAnchors = sortedStatements
        .filter((s) => s.totalEquity !== null && s.totalEquity > 0)
        .map((s) => ({ time: new Date(s.periodEnd).getTime(), value: s.totalEquity as number }));

      const latestEquity =
        equityAnchors.length > 0 ? equityAnchors[equityAnchors.length - 1].value : null;

      const bvpsAnchors: Array<{ time: number; value: number }> = [];
      if (equityAnchors.length > 0 && latestEquity) {
        for (const anchor of equityAnchors) {
          const bvps =
            latestBvps !== null
              ? latestBvps * (anchor.value / latestEquity)
              : shares
              ? anchor.value / shares
              : null;
          if (bvps !== null && bvps > 0) {
            bvpsAnchors.push({ time: anchor.time, value: bvps });
          }
        }
      }
      if (latestBvps !== null && bars.length > 0) {
        const latestBarTime = new Date(bars[bars.length - 1].date).getTime();
        if (
          bvpsAnchors.length === 0 ||
          latestBarTime > bvpsAnchors[bvpsAnchors.length - 1].time
        ) {
          bvpsAnchors.push({ time: latestBarTime, value: latestBvps });
        }
      }

      if (bvpsAnchors.length === 0 || bars.length === 0) {
        return {
          points: [],
          lineLabel: 'Price to Book',
          barLabel: 'Book Value (₹)',
          leftAxisLabel: 'Book Value (₹)',
          rightAxisLabel: 'P/B',
          medianLabelPrefix: 'Median P/B',
          medianValue: null,
          linePrefix: '',
          lineSuffix: 'x',
          barPrefix: '₹',
          barSuffix: '',
          barSize: valuationBarSize,
          showLineDots: false,
          unavailableReason:
            'Book value per share data is unavailable to compute historical Price to Book.',
        };
      }

      const rawPoints: ChartPoint[] = bars.map((bar) => {
        const t = new Date(bar.date).getTime();
        const bvps = interpolateSeriesValue(t, bvpsAnchors);
        const pb = bvps && bvps > 0 ? bar.close / bvps : null;
        return {
          date: bar.date,
          lineValue: pb !== null && pb > 0 && pb < 150 ? Number(pb.toFixed(2)) : null,
          barValue: null,
          rawBarValue: bvps !== null ? Number(bvps.toFixed(1)) : null,
        };
      });

      const spaced = applySpacedBars(rawPoints, columnCount);
      const vals = spaced.map((p) => p.lineValue).filter((v): v is number => v !== null);

      return {
        points: spaced,
        lineLabel: 'Price to Book',
        barLabel: 'Book Value (₹)',
        leftAxisLabel: 'Book Value (₹)',
        rightAxisLabel: 'P/B',
        medianLabelPrefix: 'Median P/B',
        medianValue: calculateMedian(vals),
        linePrefix: '',
        lineSuffix: 'x',
        barPrefix: '₹',
        barSuffix: '',
        barSize: valuationBarSize,
        showLineDots: false,
        unavailableReason:
          vals.length === 0 ? 'Historical Price to Book could not be computed for this range.' : null,
      };
    }

    // 6. Market Cap / Sales
    const revenueAnchors = sortedStatements
      .filter((s) => s.totalRevenue !== null && s.totalRevenue > 0)
      .map((s) => ({ time: new Date(s.periodEnd).getTime(), value: s.totalRevenue as number }));

    if (revenueAnchors.length === 0 || !shares || bars.length === 0) {
      return {
        points: [],
        lineLabel: 'Market Cap / Sales',
        barLabel: 'Sales (₹ Cr)',
        leftAxisLabel: 'Sales (₹ Cr)',
        rightAxisLabel: 'Mcap / Sales',
        medianLabelPrefix: 'Median P/S',
        medianValue: null,
        linePrefix: '',
        lineSuffix: 'x',
        barPrefix: '₹',
        barSuffix: ' Cr',
        barSize: valuationBarSize,
        showLineDots: false,
        unavailableReason:
          'Annual revenue or market capitalization data is unavailable for Market Cap / Sales.',
      };
    }

    const rawPoints: ChartPoint[] = bars.map((bar) => {
      const t = new Date(bar.date).getTime();
      const revenue = interpolateSeriesValue(t, revenueAnchors);
      const ps = revenue && revenue > 0 ? (bar.close * shares) / revenue : null;
      return {
        date: bar.date,
        lineValue: ps !== null && ps > 0 && ps < 200 ? Number(ps.toFixed(2)) : null,
        barValue: null,
        rawBarValue: revenue !== null ? Number((revenue / 1e7).toFixed(0)) : null,
      };
    });

    const spaced = applySpacedBars(rawPoints, columnCount);
    const vals = spaced.map((p) => p.lineValue).filter((v): v is number => v !== null);

    return {
      points: spaced,
      lineLabel: 'Market Cap / Sales',
      barLabel: 'Sales (₹ Cr)',
      leftAxisLabel: 'Sales (₹ Cr)',
      rightAxisLabel: 'Mcap / Sales',
      medianLabelPrefix: 'Median P/S',
      medianValue: calculateMedian(vals),
      linePrefix: '',
      lineSuffix: 'x',
      barPrefix: '₹',
      barSuffix: ' Cr',
      barSize: valuationBarSize,
      showLineDots: false,
      unavailableReason:
        vals.length === 0
          ? 'Historical Market Cap / Sales could not be computed for this range.'
          : null,
    };
  }, [metricMode, bars, quote, fundamentals, sortedStatements, metricMap]);

  const activeMoreOption = MORE_METRICS.find((m) => m.key === metricMode);
  const isAnnualOnly = metricMode === 'salesMargin';

  const formatMetricNumber = (value: number | null, prefix: string, suffix: string) => {
    if (value === null || !Number.isFinite(value)) return 'N/A';
    const formatted =
      Math.abs(value) >= 1000
        ? value.toLocaleString('en-IN', { maximumFractionDigits: 1 })
        : value.toFixed(Math.abs(value) < 10 ? 2 : 1);
    return `${prefix}${formatted}${suffix}`;
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      {/* Top Toolbar: Timeframes on left, Metric Mode + More dropdown on right */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden divide-x divide-slate-200"
          role="group"
          aria-label="Chart timeframe"
        >
          {RANGES.map((item) => {
            const isActive = range === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setRange(item.key)}
                className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-600 font-semibold'
                    : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div
            ref={dropdownRef}
            className="relative inline-flex items-center rounded-md border border-slate-300 bg-white divide-x divide-slate-200"
            role="group"
            aria-label="Chart metric view"
          >
            <button
              type="button"
              onClick={() => {
                setMetricMode('price');
                setMoreOpen(false);
              }}
              className={`rounded-l-md px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'price'
                  ? 'bg-indigo-50 text-indigo-600 font-semibold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
              }`}
            >
              Price
            </button>

            <button
              type="button"
              onClick={() => {
                setMetricMode('pe');
                setMoreOpen(false);
              }}
              className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'pe'
                  ? 'bg-indigo-50 text-indigo-600 font-semibold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
              }`}
            >
              PE Ratio
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 rounded-r-md px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                activeMoreOption || moreOpen
                  ? 'bg-indigo-50 text-indigo-600 font-semibold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
              }`}
            >
              <span>{activeMoreOption ? activeMoreOption.label : 'More'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1.5 w-48 rounded-lg border border-slate-200 bg-white py-1.5 shadow-lg"
              >
                {MORE_METRICS.map((opt) => {
                  const selected = metricMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMetricMode(opt.key);
                        setMoreOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-4 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-indigo-600" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Dual-Axis Chart */}
      <div className="mt-5 h-[360px] w-full">
        {loading && !isAnnualOnly ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-slate-100 bg-slate-50/70 text-xs text-slate-500">
            Loading verified historical series…
          </div>
        ) : error && !isAnnualOnly ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-4 text-xs text-rose-700">
            {error}
          </div>
        ) : chartConfig.unavailableReason ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50/60 px-6 text-center text-xs text-slate-500">
            {chartConfig.unavailableReason}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartConfig.points}
              margin={{ top: 12, right: 16, left: 12, bottom: 8 }}
            >
              <CartesianGrid stroke="#E2E8F0" vertical={false} />

              <XAxis
                dataKey="date"
                tickFormatter={(val: string) => formatAxisDate(val, range, isAnnualOnly)}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={48}
              />

              <YAxis
                yAxisId="left"
                orientation="left"
                domain={
                  metricMode === 'price'
                    ? [0, (dataMax: number) => Math.max(dataMax * 3.2, 1)]
                    : ['auto', 'auto']
                }
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatCompactAxisValue}
                width={58}
                label={{
                  value: chartConfig.leftAxisLabel,
                  angle: -90,
                  position: 'insideLeft',
                  offset: -2,
                  style: { fill: '#64748B', fontSize: 11, textAnchor: 'middle' },
                }}
              />

              <YAxis
                yAxisId="right"
                orientation="right"
                domain={['auto', 'auto']}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) =>
                  metricMode === 'salesMargin' ? `${v}%` : formatCompactAxisValue(v)
                }
                width={56}
                label={{
                  value: chartConfig.rightAxisLabel,
                  angle: 90,
                  position: 'insideRight',
                  offset: -2,
                  style: { fill: '#64748B', fontSize: 11, textAnchor: 'middle' },
                }}
              />

              <Tooltip
                cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0].payload as ChartPoint;
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
                      <div className="font-semibold text-slate-900 mb-1.5">
                        {formatTooltipDate(point.date)}
                      </div>
                      <div className="space-y-1 tabular-nums">
                        {showLine && point.lineValue !== null && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <span className="h-2 w-2 rounded-full bg-indigo-500" />
                              {chartConfig.lineLabel}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatMetricNumber(
                                point.lineValue,
                                chartConfig.linePrefix,
                                chartConfig.lineSuffix
                              )}
                            </span>
                          </div>
                        )}

                        {metricMode === 'price' && showDma50 && point.dma50 != null && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              50 DMA
                            </span>
                            <span className="font-medium text-slate-800">
                              ₹{point.dma50.toFixed(2)}
                            </span>
                          </div>
                        )}

                        {metricMode === 'price' && showDma200 && point.dma200 != null && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <span className="h-2 w-2 rounded-full bg-slate-500" />
                              200 DMA
                            </span>
                            <span className="font-medium text-slate-800">
                              ₹{point.dma200.toFixed(2)}
                            </span>
                          </div>
                        )}

                        {showBars && point.rawBarValue !== null && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <span className="h-2 w-2 rounded-xs bg-indigo-300" />
                              {chartConfig.barLabel}
                            </span>
                            <span className="font-medium text-slate-800">
                              {metricMode === 'price'
                                ? point.rawBarValue.toLocaleString('en-IN')
                                : formatMetricNumber(
                                    point.rawBarValue,
                                    chartConfig.barPrefix,
                                    chartConfig.barSuffix
                                  )}
                            </span>
                          </div>
                        )}

                        {showMedian && chartConfig.medianValue !== null && (
                          <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-slate-100 text-[11px] text-slate-500">
                            <span>{chartConfig.medianLabelPrefix}</span>
                            <span className="font-medium">
                              {chartConfig.medianValue.toFixed(1)}
                              {chartConfig.lineSuffix}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }}
              />

              {showBars && (
                <Bar
                  yAxisId="left"
                  dataKey="barValue"
                  name={chartConfig.barLabel}
                  fill="#C3D0FA"
                  radius={[2, 2, 0, 0]}
                  barSize={chartConfig.barSize}
                  isAnimationActive={false}
                />
              )}

              {showMedian && chartConfig.medianValue !== null && (
                <ReferenceLine
                  yAxisId="right"
                  y={chartConfig.medianValue}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
              )}

              {metricMode === 'price' && showDma50 && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="dma50"
                  name="50 DMA"
                  stroke="#D97706"
                  strokeWidth={1.3}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}

              {metricMode === 'price' && showDma200 && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="dma200"
                  name="200 DMA"
                  stroke="#64748B"
                  strokeWidth={1.3}
                  strokeDasharray="4 3"
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}

              {showLine && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="lineValue"
                  name={chartConfig.lineLabel}
                  stroke="#6366F1"
                  strokeWidth={1.8}
                  dot={chartConfig.showLineDots ? { r: 3.5, fill: '#6366F1', strokeWidth: 0 } : false}
                  activeDot={{ r: 4, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Bottom Centered Interactive Checkbox Legend */}
      {!chartConfig.unavailableReason && chartConfig.points.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <LegendToggle
            checked={showLine}
            onChange={() => setShowLine((prev) => !prev)}
            color="#6366F1"
            label={chartConfig.lineLabel}
          />

          {chartConfig.medianValue !== null && (
            <LegendToggle
              checked={showMedian}
              onChange={() => setShowMedian((prev) => !prev)}
              color="#94A3B8"
              label={`${chartConfig.medianLabelPrefix} = ${chartConfig.medianValue.toFixed(1)}${chartConfig.lineSuffix}`}
            />
          )}

          {metricMode === 'price' && (
            <>
              <LegendToggle
                checked={showDma50}
                onChange={() => setShowDma50((prev) => !prev)}
                color="#D97706"
                label="50 DMA"
              />
              <LegendToggle
                checked={showDma200}
                onChange={() => setShowDma200((prev) => !prev)}
                color="#64748B"
                label="200 DMA"
              />
            </>
          )}

          <LegendToggle
            checked={showBars}
            onChange={() => setShowBars((prev) => !prev)}
            color="#A5B4FC"
            label={chartConfig.barLabel}
          />
        </div>
      )}

      {rangeNote && !isAnnualOnly && (
        <p className="mt-2.5 text-center text-[11px] text-amber-700">{rangeNote}</p>
      )}
    </section>
  );
}
