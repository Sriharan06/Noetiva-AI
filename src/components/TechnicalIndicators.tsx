import { useState } from 'react';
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
import { TechnicalAnalysisResult, TechnicalSignal } from '../types/stock.ts';

interface TechnicalIndicatorsProps {
  technicals: TechnicalAnalysisResult;
}

export default function TechnicalIndicators({ technicals }: TechnicalIndicatorsProps) {
  const [signalFilter, setSignalFilter] = useState<'ALL' | TechnicalSignal>('ALL');

  const filtered = technicals.indicators.filter((ind) =>
    signalFilter === 'ALL' ? true : ind.signal === signalFilter
  );

  const signalColor = (sig: TechnicalSignal) => {
    switch (sig) {
      case 'Bullish':
        return 'text-emerald-700';
      case 'Bearish':
        return 'text-rose-700';
      case 'Neutral':
        return 'text-amber-700';
      default:
        return 'text-slate-500';
    }
  };

  const hasRsi = technicals.chartSeries.some((d) => d.rsi14 !== null);
  const hasMacd = technicals.chartSeries.some((d) => d.macd !== null);

  return (
    <section className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Technical Indicators ({technicals.availableCount}/{technicals.totalCount} Computed)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Calculated from {technicals.tradingDaysAvailable} verified NSE trading days · Indicators requiring more bars display N/A
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 border border-slate-200 self-start">
            {(['ALL', 'Bullish', 'Neutral', 'Bearish'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSignalFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  signalFilter === tab
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-4">Indicator</th>
                <th className="py-3 px-4 text-right">Current Value</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Signal</th>
                <th className="py-3 pl-4 pr-5">Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filtered.map((ind) => (
                <tr key={ind.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pl-5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                    {ind.name}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    <div>{ind.formattedValue}</div>
                    {ind.secondaryValue && (
                      <div className="text-[11px] font-normal text-slate-500">
                        {ind.secondaryValue}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {ind.period}
                  </td>
                  <td className={`py-3 px-4 font-mono font-semibold whitespace-nowrap ${signalColor(ind.signal)}`}>
                    {ind.signal}
                  </td>
                  <td className="py-3 pl-4 pr-5 text-slate-700 min-w-[260px]">
                    {ind.interpretation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Momentum & Oscillator Subcharts */}
      {(hasRsi || hasMacd) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {hasRsi && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  RSI (14-Day) Momentum Channel
                </h3>
                <span className="font-mono text-[11px] text-slate-500">
                  Overbought 70 · Oversold 30
                </span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={technicals.chartSeries}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} minTickGap={30} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 10 }} width={32} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#0F172A',
                      }}
                    />
                    <ReferenceLine y={70} stroke="#E11D48" strokeDasharray="3 3" />
                    <ReferenceLine y={30} stroke="#059669" strokeDasharray="3 3" />
                    <Line
                      type="monotone"
                      dataKey="rsi14"
                      name="RSI 14"
                      stroke="#0891B2"
                      strokeWidth={1.8}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {hasMacd && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  MACD (12, 26, 9) & Histogram
                </h3>
                <span className="font-mono text-[11px] text-slate-500">
                  MACD vs Signal Line
                </span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={technicals.chartSeries}>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} minTickGap={30} />
                    <YAxis tick={{ fill: '#64748B', fontSize: 10 }} width={40} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#0F172A',
                      }}
                    />
                    <ReferenceLine y={0} stroke="#94A3B8" />
                    <Bar dataKey="macdHist" name="Histogram" fill="#2563EB" opacity={0.45} />
                    <Line
                      type="monotone"
                      dataKey="macd"
                      name="MACD"
                      stroke="#0891B2"
                      strokeWidth={1.6}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="macdSignal"
                      name="Signal"
                      stroke="#D97706"
                      strokeWidth={1.4}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
