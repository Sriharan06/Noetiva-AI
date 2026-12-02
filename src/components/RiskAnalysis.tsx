import { RiskItem } from '../types/stock.ts';

interface RiskAnalysisProps {
  risks: RiskItem[];
}

export default function RiskAnalysis({ risks }: RiskAnalysisProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Risk Analysis & Key Sensitivities
        </h2>
        <span className="font-mono text-xs text-slate-500">{risks.length} factors</span>
      </div>

      <div className="mt-4 divide-y divide-slate-200">
        {risks.map((risk, idx) => {
          const sevColor =
            risk.severity === 'High'
              ? 'text-rose-700'
              : risk.severity === 'Moderate'
              ? 'text-amber-700'
              : 'text-slate-500';

          return (
            <div key={idx} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
              <div className="w-48 shrink-0">
                <div className="text-xs font-semibold text-slate-900">{risk.category}</div>
                <div className={`mt-0.5 font-mono text-[11px] font-semibold ${sevColor}`}>
                  Severity: {risk.severity}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{risk.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
