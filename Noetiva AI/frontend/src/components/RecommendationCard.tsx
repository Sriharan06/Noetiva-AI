"use client";

import { StockAnalysisPayload } from "@/services/api";

const VERDICT_COLORS: Record<string, string> = {
  BUY: "border-emerald-200 bg-emerald-50 text-emerald-800",
  HOLD: "border-amber-200 bg-amber-50 text-amber-800",
  AVOID: "border-rose-200 bg-rose-50 text-rose-800",
  "INSUFFICIENT DATA": "border-slate-300 bg-slate-100 text-slate-700",
};

export function RecommendationCard({ data }: { data: StockAnalysisPayload }) {
  const { scoring, recommendation } = data;
  const verdictStyle =
    VERDICT_COLORS[recommendation.verdict] || VERDICT_COLORS["INSUFFICIENT DATA"];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-lg border px-4 py-1.5 text-lg font-bold ${verdictStyle}`}>
              {recommendation.verdict}
            </span>
            <span className="text-xs font-medium text-slate-600">
              Confidence: <strong className="text-slate-900">{recommendation.confidence}</strong>
            </span>
            <span className="text-xs font-medium text-slate-600">
              Data Coverage: <strong className="text-blue-700">{scoring.data_coverage}%</strong>
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-900">
            {recommendation.decision_headline}
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
            {recommendation.summary}
          </p>
          {recommendation.decision_reasons?.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-700">
              {recommendation.decision_reasons.map((reason, idx) => (
                <li key={idx}>• {reason}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-500">Overall Score</div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-blue-700">
              {scoring.overall_score}
              <span className="text-xs text-slate-500">/100</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-500">Fundamental</div>
            <div className="tabular-nums mt-1 text-xl font-semibold text-slate-900">
              {scoring.fundamental_score}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-500">Technical</div>
            <div className="tabular-nums mt-1 text-xl font-semibold text-slate-900">
              {scoring.technical_score}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
          <h3 className="text-sm font-semibold text-emerald-800">Key Strengths (Pros)</h3>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
            {recommendation.pros.length ? (
              recommendation.pros.map((pro, idx) => <li key={idx}>• {pro}</li>)
            ) : (
              <li className="text-slate-500">No positive signals verified yet.</li>
            )}
          </ul>
        </div>

        <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
          <h3 className="text-sm font-semibold text-rose-800">Key Concerns (Cons & Risks)</h3>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
            {recommendation.cons.length ? (
              recommendation.cons.map((con, idx) => <li key={idx}>• {con}</li>)
            ) : (
              <li className="text-slate-500">No major fundamental flags triggered.</li>
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
