import { MarketFreshness } from '../types/stock.ts';

interface DataFreshnessProps {
  freshness: MarketFreshness;
}

export default function DataFreshness({ freshness }: DataFreshnessProps) {
  const isLive = freshness.freshnessLabel.toLowerCase().includes('live');
  const syncedTimeIst = new Date(freshness.fetchedAtIso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 rounded-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          {isLive && (
            <span
              className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"
              aria-hidden="true"
            />
          )}
          <span>Data Source: {freshness.provider}</span>
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-slate-800">
          Quote Date: {freshness.tradingDateIst}
        </span>
        <span aria-hidden="true">·</span>
        <span>Status: {freshness.freshnessLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-slate-700">
          Synced: {syncedTimeIst} IST
        </span>
      </div>
      <div className="text-[11px] text-slate-500">{freshness.disclaimer}</div>
    </div>
  );
}
