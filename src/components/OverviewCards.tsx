import { FundamentalAnalysisResult } from '../types/stock.ts';

interface OverviewCardsProps {
  overview: FundamentalAnalysisResult['overviewCards'];
  sector: string;
}

export default function OverviewCards({ overview, sector }: OverviewCardsProps) {
  const items = [
    { label: 'Market Cap', value: overview.marketCap },
    { label: 'Current Price', value: overview.currentPrice },
    { label: 'High / Low (52W)', value: overview.highLow52W },
    { label: 'Stock P/E', value: overview.stockPE },
    { label: 'Book Value', value: overview.bookValue },
    { label: 'Dividend Yield', value: overview.dividendYield },
    { label: 'ROCE', value: overview.roce },
    { label: 'ROE', value: overview.roe },
    { label: 'Face Value', value: overview.faceValue },
    { label: 'Debt to Equity', value: overview.debtToEquity },
  ];

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Key Financial Ratios
        </h2>
        <span className="text-xs text-slate-500">
          Benchmark Profile: {sector}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`flex items-center justify-between px-5 py-3.5 ${
              idx >= 5 ? 'lg:border-t lg:border-slate-200' : ''
            } ${idx >= 2 ? 'sm:border-t sm:border-slate-200 lg:border-t-0' : ''}`}
          >
            <span className="text-xs text-slate-500">{item.label}</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
