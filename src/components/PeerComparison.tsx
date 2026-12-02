import { ArrowUpDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PeerComparisonRow } from '../types/stock.ts';

interface PeerComparisonProps {
  peers: PeerComparisonRow[];
  sector: string;
  onSelectSymbol: (symbol: string) => void;
}

type SortKey =
  | 'peerRank'
  | 'currentPrice'
  | 'marketCap'
  | 'peRatio'
  | 'dividendYieldPct'
  | 'roePct'
  | 'rocePct'
  | 'revenueGrowthPct'
  | 'netProfitGrowthPct'
  | 'debtToEquity'
  | 'operatingMarginPct';

export default function PeerComparison({
  peers,
  sector,
  onSelectSymbol,
}: PeerComparisonProps) {
  const [sortKey, setSortKey] = useState<SortKey>('peerRank');
  const [asc, setAsc] = useState(true);
  const [filterText, setFilterText] = useState('');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setAsc(key === 'peerRank' || key === 'peRatio' || key === 'debtToEquity');
    }
  };

  const rows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = peers.filter(
      (p) =>
        !q ||
        p.symbol.toLowerCase().includes(q) ||
        p.companyName.toLowerCase().includes(q)
    );
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return asc ? av - bv : bv - av;
    });
  }, [peers, sortKey, asc, filterText]);

  const fmtCr = (val: number | null) => {
    if (val === null) return 'N/A';
    return `₹${Math.round(val / 1e7).toLocaleString('en-IN')} Cr`;
  };

  const fmtNum = (val: number | null, suffix = '', decimals = 2) => {
    if (val === null) return 'N/A';
    return `${val.toFixed(decimals)}${suffix}`;
  };

  const columns: Array<{ key: SortKey; label: string; align?: 'right' | 'left' }> = [
    { key: 'peerRank', label: 'Rank', align: 'left' },
    { key: 'currentPrice', label: 'CMP ₹', align: 'right' },
    { key: 'marketCap', label: 'Market Cap', align: 'right' },
    { key: 'peRatio', label: 'P/E', align: 'right' },
    { key: 'dividendYieldPct', label: 'Div Yld', align: 'right' },
    { key: 'roePct', label: 'ROE %', align: 'right' },
    { key: 'rocePct', label: 'ROCE %', align: 'right' },
    { key: 'revenueGrowthPct', label: 'Rev Gr %', align: 'right' },
    { key: 'netProfitGrowthPct', label: 'PAT Gr %', align: 'right' },
    { key: 'debtToEquity', label: 'D/E', align: 'right' },
    { key: 'operatingMarginPct', label: 'OPM %', align: 'right' },
  ];

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Peer Comparison ({sector})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Same-sector NSE companies ranked on comparable profitability, growth, and balance-sheet ratios
          </p>
        </div>

        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter peers…"
          className="h-8 w-full sm:w-48 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-3 pl-5 pr-4">Company</th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-3 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
                  >
                    <span>{col.label}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
            {rows.map((p) => (
              <tr
                key={p.symbol}
                className={`transition-colors ${
                  p.isTarget ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <td className="py-3 pl-5 pr-4 font-sans">
                  <button
                    type="button"
                    onClick={() => onSelectSymbol(p.symbol)}
                    className="text-left group"
                  >
                    <div className="font-semibold text-blue-600 group-hover:underline">
                      {p.companyName} {p.isTarget ? '(Selected)' : ''}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">{p.symbol}</div>
                  </button>
                </td>
                <td className="py-3 px-3 text-slate-800">
                  {p.peerRank !== null ? `#${p.peerRank}` : 'N/A'}
                </td>
                <td className="py-3 px-3 text-right text-slate-900 font-medium">
                  {p.currentPrice !== null ? `₹${p.currentPrice.toFixed(2)}` : 'N/A'}
                </td>
                <td className="py-3 px-3 text-right text-slate-700">{fmtCr(p.marketCap)}</td>
                <td className="py-3 px-3 text-right text-slate-800">{fmtNum(p.peRatio, 'x', 1)}</td>
                <td className="py-3 px-3 text-right text-slate-700">
                  {fmtNum(p.dividendYieldPct, '%', 2)}
                </td>
                <td className="py-3 px-3 text-right text-slate-800">{fmtNum(p.roePct, '%', 1)}</td>
                <td className="py-3 px-3 text-right text-slate-800">{fmtNum(p.rocePct, '%', 1)}</td>
                <td className="py-3 px-3 text-right text-slate-700">
                  {fmtNum(p.revenueGrowthPct, '%', 1)}
                </td>
                <td className="py-3 px-3 text-right text-slate-700">
                  {fmtNum(p.netProfitGrowthPct, '%', 1)}
                </td>
                <td className="py-3 px-3 text-right text-slate-700">{fmtNum(p.debtToEquity, 'x', 2)}</td>
                <td className="py-3 px-3 text-right text-slate-800">
                  {fmtNum(p.operatingMarginPct, '%', 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
