import { Check, Minus } from 'lucide-react';
import { InsightItem } from '../types/stock.ts';

interface ProsConsProps {
  positiveFactors: InsightItem[];
  negativeFactors: InsightItem[];
}

export default function ProsCons({ positiveFactors, negativeFactors }: ProsConsProps) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="font-display text-sm font-semibold text-emerald-700">
            Pros (Positive Financial Signals)
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {positiveFactors.length} identified
          </span>
        </div>

        {positiveFactors.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No strong positive signals met sector benchmarks from available verified data.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {positiveFactors.map((item, idx) => (
              <li key={`${item.metricRef}-${idx}`} className="flex items-start gap-2.5">
                <Check className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                <div>
                  <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="font-display text-sm font-semibold text-rose-700">
            Cons (Negative Financial Signals & Risks)
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {negativeFactors.length} identified
          </span>
        </div>

        {negativeFactors.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No major fundamental or technical weaknesses flagged relative to sector thresholds.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {negativeFactors.map((item, idx) => (
              <li key={`${item.metricRef}-${idx}`} className="flex items-start gap-2.5">
                <Minus className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
