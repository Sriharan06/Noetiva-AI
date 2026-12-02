import DataFreshness from '../components/DataFreshness.tsx';
import FundamentalTable from '../components/FundamentalTable.tsx';
import RiskAnalysis from '../components/RiskAnalysis.tsx';
import TechnicalIndicators from '../components/TechnicalIndicators.tsx';
import { CompleteStockAnalysis } from '../types/stock.ts';

interface StockAnalysisPageProps {
  analysis: CompleteStockAnalysis | null;
  loading: boolean;
  error: string | null;
  onSelectSymbol?: (symbol: string) => void;
}

function fmtCr(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  return `₹${Math.round(val / 1e7).toLocaleString('en-IN')} Cr`;
}

export default function StockAnalysisPage({
  analysis,
  loading,
  error,
  onSelectSymbol,
}: StockAnalysisPageProps) {
  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-64 rounded-lg border border-slate-200 bg-slate-100 animate-pulse" />
        <div className="h-64 rounded-lg border border-slate-200 bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  if (!analysis) {
    const quickPicks = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'ITC', 'SUNPHARMA', 'BAJFINANCE'];
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Select an NSE/BSE Company for Deep-Dive Analysis
        </h2>
        <p className="mt-1.5 text-xs text-slate-500">
          Use the search bar above or choose a stock below to inspect its 16 fundamental ratios, financial statements, and 17 technical indicators.
        </p>
        {onSelectSymbol && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {quickPicks.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => onSelectSymbol(sym)}
                className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              >
                {sym}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const annual = analysis.statements.annual;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {analysis.listing.companyName} — Deep-Dive Analysis
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            NSE: {analysis.listing.nseSymbol} · BSE: {analysis.listing.bseCode} ·{' '}
            {analysis.listing.sector}
          </p>
        </div>
      </div>

      <DataFreshness freshness={analysis.quote.freshness} />

      <FundamentalTable fundamentals={analysis.fundamentals} />

      {/* Annual Financial Statements */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Annual Financial Statements (INR Crores)
            </h2>
            <p className="text-xs text-slate-500">
              Source: {analysis.statements.provider}
            </p>
          </div>
        </div>

        {annual.length === 0 ? (
          <div className="p-5 text-xs text-slate-500">
            Annual financial statements are unavailable from the data provider for this symbol.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-4">Line Item (₹ Cr)</th>
                  {annual.map((p) => (
                    <th key={p.periodEnd} className="py-3 px-4 text-right font-mono">
                      FY {p.periodEnd}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
                {(
                  [
                    ['Total Revenue', 'totalRevenue'],
                    ['Gross Profit', 'grossProfit'],
                    ['Operating Income', 'operatingIncome'],
                    ['Net Profit (PAT)', 'netIncome'],
                    ['Total Assets', 'totalAssets'],
                    ['Total Equity', 'totalEquity'],
                    ['Total Debt', 'totalDebt'],
                    ['Cash & Equivalents', 'cashAndEquivalents'],
                    ['Operating Cash Flow', 'operatingCashFlow'],
                    ['Free Cash Flow', 'freeCashFlow'],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key} className="hover:bg-slate-50">
                    <td className="py-2.5 pl-5 pr-4 font-sans font-medium text-slate-900">
                      {label}
                    </td>
                    {annual.map((p) => (
                      <td key={p.periodEnd} className="py-2.5 px-4 text-right text-slate-800">
                        {fmtCr(p[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TechnicalIndicators technicals={analysis.technicals} />

      <RiskAnalysis risks={analysis.recommendation.risks} />
    </div>
  );
}
