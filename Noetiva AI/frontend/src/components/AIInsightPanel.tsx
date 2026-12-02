"use client";

import { useEffect, useState } from "react";
import { GeminiInsightResponse, fetchAIExplanation } from "@/services/api";

export function AIInsightPanel({ symbol }: { symbol: string }) {
  const [insight, setInsight] = useState<GeminiInsightResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setInsight(null);

    fetchAIExplanation(symbol, 0.6, 0.4, false, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setInsight(res);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Failed to generate Gemini analysis."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [symbol]);

  async function handleRegenerate() {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAIExplanation(symbol, 0.6, 0.4, true);
      setInsight(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate Gemini analysis.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Google Gemini Financial Explanation, Reasoning &amp; Risk Summary
          </h2>
          <p className="text-xs text-slate-500">
            Grounded strictly in server-calculated Alpha Vantage fundamentals, technicals, news, and score.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRegenerate}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? "Synthesizing Insights..." : "Regenerate AI Summary"}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !insight && (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-slate-100" />
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-slate-100" />
        </div>
      )}

      {insight && (
        <div className="mt-5 space-y-4 text-sm text-slate-700">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Executive Summary ({insight.model})
            </div>
            <p className="mt-1.5 leading-relaxed">{insight.analysis.executive_summary}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Fundamental Assessment
              </div>
              <p className="mt-1.5 leading-relaxed">{insight.analysis.fundamental_assessment}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Technical Assessment
              </div>
              <p className="mt-1.5 leading-relaxed">{insight.analysis.technical_assessment}</p>
            </div>
          </div>

          {insight.analysis.risk_summary && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                AI Risk Summary
              </div>
              <p className="mt-1.5 leading-relaxed text-slate-800">
                {insight.analysis.risk_summary}
              </p>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-800">
              Verdict Rationale &amp; Investor Suitability
            </div>
            <p className="mt-1.5 leading-relaxed">{insight.analysis.verdict_rationale}</p>
            <p className="mt-2 text-xs text-slate-500">{insight.analysis.investor_suitability}</p>
          </div>
        </div>
      )}
    </section>
  );
}
